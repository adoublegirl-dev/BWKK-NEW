const prisma = require('../config/database');
const contentSecurity = require('./content-security.service');
const { ApiError } = require('../utils/response');

const MAX_ACTIVE_ADS = 5;

/**
 * 计算轮播广告展示时长所需积分
 * @param {Date} startTime - 展示开始时间
 * @param {Date} endTime - 展示结束时间
 * @returns {{ points: number, fullDays: number, extraBlocks: number, remainderMinutes: number }}
 */
function calculatePoints(startTime, endTime) {
  const totalMs = endTime.getTime() - startTime.getTime();
  if (totalMs < 0) throw new ApiError(400, '结束时间不能早于开始时间');

  const totalMinutes = Math.floor(totalMs / 60000);
  const totalHours = totalMinutes / 60;

  if (totalHours < 24) {
    throw new ApiError(400, '轮播广告的展示跨度至少需要1天（24小时）');
  }

  const fullDays = Math.floor(totalHours / 24);
  const remainderHours = totalHours - fullDays * 24;
  const extraBlocks = Math.floor(remainderHours / 6);
  const remainderMinutes = Math.round((remainderHours - extraBlocks * 6) * 60);

  const points = fullDays * 100 + extraBlocks * 25;
  return { points, fullDays, extraBlocks, remainderMinutes };
}

/**
 * 校验 startTime 是否在当前时间至少 6 小时后
 */
function validateStartTime(startTime) {
  const minStart = new Date(Date.now() + 6 * 60 * 60 * 1000);
  if (startTime <= minStart) {
    throw new ApiError(400, '轮播广告的展示开始时间必须在当前时间至少6小时后，以预留审核时间');
  }
}

/**
 * 商家创建轮播广告
 */
async function createRotation(merchantId, data) {
  const { title, description, imageUrl, linkPostId, startTime, endTime, sortWeight = 50 } = data;
  await contentSecurity.moderateText(title + (description || ''));
  if (linkPostId) {
    const post = await prisma.post.findUnique({ where: { id: linkPostId } });
    if (!post || post.userId !== merchantId) throw new ApiError(400, '关联帖子无效或不属于该商家');
  }

  const start = new Date(startTime);
  const end = new Date(endTime);

  validateStartTime(start);
  const { points } = calculatePoints(start, end);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: merchantId } });
    const available = user.totalPoints - user.frozenPoints;
    if (available < points) throw new ApiError(400, '积分不足，需要 ' + points + ' 积分（当前可用：' + available + '）');

    const created = await tx.rotationAd.create({
      data: {
        merchantId, title, description: description || null, imageUrl,
        linkPostId: linkPostId || null, sortWeight,
        status: 'pending', pointsCost: points,
        startTime: start, endTime: end,
      },
    });
    await tx.user.update({ where: { id: merchantId }, data: { frozenPoints: { increment: points } } });
    return created;
  });
}

/**
 * 获取商家轮播列表
 */
async function getMerchantRotations(merchantId, status) {
  const where = { merchantId };
  if (status && status !== 'all') where.status = status;
  return prisma.rotationAd.findMany({
    where, orderBy: { createdAt: 'desc' },
    include: { linkPost: { select: { id: true, title: true } } },
  });
}

/**
 * 获取商家当前活跃的轮播（已开始且未结束）
 */
/**
 * 生成活跃广告的过滤条件（兼容旧数据的 expiresAt）
 */
function activeWhere(merchantId) {
  const now = new Date();
  const base = {
    status: 'approved',
    OR: [
      { endTime: { gt: now } },
      { endTime: null, expiresAt: { gt: now } },
    ],
  };
  if (merchantId) base.merchantId = merchantId;
  // startTime 检查：已开始 或 旧数据无 startTime
  base.AND = [
    {
      OR: [
        { startTime: { lte: now } },
        { startTime: null },
      ],
    },
  ];
  
  // 关联帖子必须处于 active 状态
  base.AND.push({
    OR: [
      { linkPostId: null },
      { linkPost: { status: 'active' } },
    ],
  });
return base;
}

async function getActiveAds(merchantId) {
  return prisma.rotationAd.findMany({
    where: activeWhere(merchantId),
    orderBy: { sortWeight: 'desc' }, take: MAX_ACTIVE_ADS,
    include: { linkPost: { select: { id: true, title: true } } },
  });
}

/**
 * 获取全局活跃轮播（已开始且未结束）
 */
async function getActiveAdsPublic() {
  return prisma.rotationAd.findMany({
    where: activeWhere(null),
    orderBy: { sortWeight: 'desc' },
    take: MAX_ACTIVE_ADS,
    include: { linkPost: { select: { id: true, title: true } } },
  });
}

/**
 * 商家更新轮播（仅 pending 或 rejected 状态可编辑）
 */
async function updateRotation(id, merchantId, data) {
  const ad = await prisma.rotationAd.findUnique({ where: { id } });
  if (!ad) throw new ApiError(404, '轮播项不存在');
  if (ad.merchantId !== merchantId) throw new ApiError(403, '无权操作');
  if (!['pending', 'rejected'].includes(ad.status)) throw new ApiError(400, '仅待审核或已拒绝状态的轮播可编辑');

  const upd = {};
  if (data.title !== undefined) upd.title = data.title;
  if (data.description !== undefined) upd.description = data.description;
  if (data.imageUrl !== undefined) upd.imageUrl = data.imageUrl;
  if (data.linkPostId !== undefined) upd.linkPostId = data.linkPostId || null;
  if (data.sortWeight !== undefined) upd.sortWeight = data.sortWeight;

  // 如果修改了时间，需要重新计算积分并调整冻结
  if (data.startTime || data.endTime) {
    const newStart = data.startTime ? new Date(data.startTime) : ad.startTime;
    const newEnd = data.endTime ? new Date(data.endTime) : ad.endTime;

    validateStartTime(newStart);
    const { points: newCost } = calculatePoints(newStart, newEnd);

    upd.startTime = newStart;
    upd.endTime = newEnd;

    const diff = newCost - ad.pointsCost;
    if (diff !== 0) {
      return prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({ where: { id: merchantId } });
        const available = user.totalPoints - user.frozenPoints;
        if (diff > 0 && available < diff) {
          throw new ApiError(400, '积分不足，需要额外 ' + diff + ' 积分');
        }
        await tx.user.update({
          where: { id: merchantId },
          data: { frozenPoints: { increment: diff } },
        });
        upd.pointsCost = newCost;
        if (ad.status === 'rejected') upd.status = 'pending';
        return tx.rotationAd.update({ where: { id }, data: upd });
      });
    }
  }

  if (ad.status === 'rejected') upd.status = 'pending';
  return prisma.rotationAd.update({ where: { id }, data: upd });
}

/**
 * 商家主动下架
 */
async function offlineRotation(id, merchantId) {
  const ad = await prisma.rotationAd.findUnique({ where: { id } });
  if (!ad) throw new ApiError(404, '轮播项不存在');
  if (ad.merchantId !== merchantId) throw new ApiError(403, '无权操作');
  if (ad.status !== 'approved') throw new ApiError(400, '仅已上线的轮播可下架');
  return prisma.rotationAd.update({ where: { id }, data: { status: 'offline', offlineAt: new Date() } });
}

async function recordClick(id) {
  return prisma.rotationAd.update({ where: { id }, data: { clickCount: { increment: 1 } } });
}

/**
 * 管理员获取轮播审核列表（含统计）
 */
async function adminGetList(params) {
  const { status, page: rawPage, pageSize: rawSize } = params;
  const page = Number(rawPage) || 1;
  const pageSize = Number(rawSize) || 20;
  const where = {};
  if (status && status !== 'all') where.status = status;

  const [list, total, statsData] = await Promise.all([
    prisma.rotationAd.findMany({
      where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { createdAt: 'desc' },
      include: {
        merchant: { select: { id: true, merchantName: true, nickname: true } },
        linkPost: { select: { id: true, title: true } },
      },
    }),
    prisma.rotationAd.count({ where }),
    // 统计面板
    Promise.all([
      prisma.rotationAd.count({ where: { status: 'pending' } }),
      prisma.rotationAd.count({ where: { status: 'approved', endTime: { gt: new Date() } } }),
      prisma.rotationAd.aggregate({ _sum: { pointsCost: true } }),
    ]),
  ]);

  const [pendingCount, activeCount, costAgg] = statsData;

  const now = new Date();
  // 活跃广告统计兼容新旧数据
  const activeCount2 = await prisma.rotationAd.count({
    where: {
      status: 'approved',
      OR: [
        { endTime: { gt: now } },
        { endTime: null, expiresAt: { gt: now } },
      ],
    },
  });

  return {
    list: list.map(ad => ({
      ...ad,
      // 给前端页面兼容 durationDays 和 cost 字段
      durationDays: ad.startTime && ad.endTime
        ? Math.ceil((ad.endTime.getTime() - ad.startTime.getTime()) / 86400000)
        : 7,
      cost: ad.pointsCost,
    })),
    total, page, pageSize,
    stats: { pendingCount, activeCount: activeCount2, totalCount: total, totalCost: costAgg._sum.pointsCost || 0 },
  };
}

/**
 * 管理员审核通过（仅 pending 且在 startTime 之前可审批）
 */
async function adminApprove(operatorId, id) {
  return prisma.$transaction(async (tx) => {
    const ad = await tx.rotationAd.findUnique({ where: { id } });
    if (!ad) throw new ApiError(404, '轮播项不存在');
    if (ad.status !== 'pending') throw new ApiError(400, '该轮播项不在待审核状态');

    const now = new Date();
    if (now >= ad.startTime) {
      throw new ApiError(400, '该轮播的展示时间已过，无法审核通过（超时未审核自动退回）');
    }

    const approveData = { status: 'approved', approvedAt: now };
    if (operatorId) approveData.operatorId = operatorId;
    await tx.rotationAd.update({ where: { id }, data: approveData });
    // 从冻结积分中扣减
    await tx.user.update({
      where: { id: ad.merchantId },
      data: { totalPoints: { decrement: ad.pointsCost }, frozenPoints: { decrement: ad.pointsCost } },
    });
    if (operatorId) {
      await tx.operationLog.create({
        data: {
          operatorId, action: 'approve_rotation', targetType: 'rotation_ad', targetId: id,
          detail: JSON.stringify({ title: ad.title, pointsCost: ad.pointsCost, startTime: ad.startTime, endTime: ad.endTime }),
        },
      });
    }
  });
}

/**
 * 管理员审核拒绝（退回冻结积分）
 */
async function adminReject(operatorId, id, reason) {
  return prisma.$transaction(async (tx) => {
    const ad = await tx.rotationAd.findUnique({ where: { id } });
    if (!ad) throw new ApiError(404, '轮播项不存在');
    if (ad.status !== 'pending') throw new ApiError(400, '该轮播项不在待审核状态');
    const rejectData = { status: 'rejected', rejectReason: reason };
    if (operatorId) rejectData.operatorId = operatorId;
    await tx.rotationAd.update({ where: { id }, data: rejectData });
    await tx.user.update({ where: { id: ad.merchantId }, data: { frozenPoints: { decrement: ad.pointsCost } } });
    if (operatorId) {
      await tx.operationLog.create({
        data: {
          operatorId, action: 'reject_rotation', targetType: 'rotation_ad', targetId: id,
          detail: JSON.stringify({ title: ad.title, reason }),
        },
      });
    }
  });
}

/**
 * 管理员强制下架（不退还积分）
 */
async function adminForceOffline(operatorId, id) {
  const ad = await prisma.rotationAd.findUnique({ where: { id } });
  if (!ad) throw new ApiError(404, '轮播项不存在');
  if (ad.status !== 'approved') throw new ApiError(400, '仅已上线的轮播可下架');
  const offlineData = { status: 'offline', offlineAt: new Date() };
  if (operatorId) offlineData.operatorId = operatorId;
  await prisma.rotationAd.update({ where: { id }, data: offlineData });
  if (operatorId) {
    await prisma.operationLog.create({
      data: {
        operatorId, action: 'force_offline_rotation', targetType: 'rotation_ad', targetId: id,
        detail: JSON.stringify({ title: ad.title }),
      },
    });
  }
}

/**
 * 定时任务：approved + endTime ≤ now → expired
 */
async function expireExpiredAds() {
  const result = await prisma.rotationAd.updateMany({
    where: { status: 'approved', endTime: { lte: new Date() } },
    data: { status: 'expired' },
  });
  return result.count;
}

/**
 * 定时任务：pending + startTime ≤ now → pending_expired（退还冻结积分）
 */
async function autoExpirePending() {
  const expired = await prisma.rotationAd.findMany({
    where: { status: 'pending', startTime: { lte: new Date() } },
  });
  for (const ad of expired) {
    await prisma.$transaction(async (tx) => {
      await tx.rotationAd.update({
        where: { id: ad.id },
        data: { status: 'pending_expired' },
      });
      await tx.user.update({
        where: { id: ad.merchantId },
        data: { frozenPoints: { decrement: ad.pointsCost } },
      });
      await tx.operationLog.create({
        data: {
          operatorId: null, action: 'pending_expire_rotation', targetType: 'rotation_ad',
          targetId: ad.id,
          detail: JSON.stringify({ title: ad.title, pointsCost: ad.pointsCost, startTime: ad.startTime }),
        },
      });
    });
  }
  return expired.length;
}



/**
 * 定时任务：当关联帖子过期/取消时，自动将轮播广告设为 expired
 */
async function expireAdsByPostExpiry() {
  const result = await prisma.rotationAd.updateMany({
    where: {
      status: 'approved',
      linkPostId: { not: null },
      linkPost: { status: { in: ['expired', 'cancelled', 'completed'] } },
    },
    data: { status: 'expired' },
  });
  return result.count;
}



/**
 * 获取轮播详情（商家查看自己的轮播）
 */
async function getDetail(rotationId, merchantId) {
  const ad = await prisma.rotationAd.findUnique({
    where: { id: rotationId },
    include: { linkPost: { select: { id: true, title: true, status: true } } },
  });
  if (!ad) throw new ApiError(404, '轮播广告不存在');
  if (ad.merchantId !== merchantId) throw new ApiError(403, '无权查看该轮播');
  return ad;
}

module.exports = {
  createRotation, getMerchantRotations, getActiveAds, getActiveAdsPublic,
  updateRotation, offlineRotation, recordClick,
  adminGetList, adminApprove, adminReject, adminForceOffline,
  expireExpiredAds, autoExpirePending,
  getDetail,
  expireAdsByPostExpiry,
  // 导出供测试
  calculatePoints,
};

