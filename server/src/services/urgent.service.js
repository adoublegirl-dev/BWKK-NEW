const prisma = require('../config/database');
const { ApiError } = require('../utils/response');

const PRICE_MAP = { 6: 50, 12: 80, 24: 120, 48: 200 };
const MAX_URGENT_POSTS = 5;

async function applyUrgent(userId, postId, duration) {
  if (!PRICE_MAP[duration]) throw new ApiError(400, '不支持的加急时长');
  const cost = PRICE_MAP[duration];
  return prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({ where: { id: postId } });
    if (!post) throw new ApiError(404, '帖子不存在');
    if (post.userId !== userId) throw new ApiError(403, '只能给自己的帖子申请加急');
    if (['pending', 'active'].includes(post.urgentStatus)) throw new ApiError(400, '该帖子已有加急申请');
    const user = await tx.user.findUnique({ where: { id: userId } });
    const available = user.totalPoints - user.frozenPoints;
    if (available < cost) throw new ApiError(400, '积分不足');
    await tx.post.update({ where: { id: postId }, data: { isUrgent: true, urgentStatus: 'pending', urgentPointsCost: cost, urgentRejectReason: null } });
    await tx.user.update({ where: { id: userId }, data: { frozenPoints: { increment: cost } } });
    return { postId, status: 'pending', cost };
  });
}

async function approveUrgent(operatorId, postId) {
  return prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({ where: { id: postId } });
    if (!post) throw new ApiError(404, '帖子不存在');
    if (post.urgentStatus !== 'pending') throw new ApiError(400, '不在待审核状态');
    const cost = post.urgentPointsCost;
    const duration = Object.entries(PRICE_MAP).find(([k, v]) => v === cost)?.[0];
    const expiresAt = new Date(Date.now() + parseInt(duration) * 60 * 60 * 1000);
    await tx.post.update({ where: { id: postId }, data: { isUrgent: true, urgentStatus: 'active', urgentExpiresAt: expiresAt } });
    await tx.user.update({ where: { id: post.userId }, data: { totalPoints: { decrement: cost }, frozenPoints: { decrement: cost } } });
    if (operatorId) {
      await tx.operationLog.create({ data: { operatorId, action: 'approve_urgent', targetType: 'post', targetId: postId, detail: JSON.stringify({ title: post.title, cost }) } });
    }
  });
}

async function rejectUrgent(operatorId, postId, reason) {
  return prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({ where: { id: postId } });
    if (!post) throw new ApiError(404, '帖子不存在');
    if (post.urgentStatus !== 'pending') throw new ApiError(400, '不在待审核状态');
    await tx.post.update({ where: { id: postId }, data: { urgentStatus: 'rejected', urgentRejectReason: reason || '审核未通过', isUrgent: false } });
    const cost = post.urgentPointsCost || 0;
    if (cost > 0) await tx.user.update({ where: { id: post.userId }, data: { frozenPoints: { decrement: cost } } });
    if (operatorId) {
      await tx.operationLog.create({ data: { operatorId, action: 'reject_urgent', targetType: 'post', targetId: postId, detail: JSON.stringify({ title: post.title, reason }) } });
    }
  });
}

async function getUrgentStatus(userId, postId) {
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { userId: true, isUrgent: true, urgentStatus: true, urgentExpiresAt: true, urgentPointsCost: true, urgentRejectReason: true } });
  if (!post) throw new ApiError(404, '帖子不存在');
  if (post.userId !== userId) throw new ApiError(403, '无权查看');
  const r = { isUrgent: post.isUrgent, status: post.urgentStatus, pointsCost: post.urgentPointsCost, rejectReason: post.urgentRejectReason };
  if (post.urgentExpiresAt) { r.expiresAt = post.urgentExpiresAt; r.remainingMs = Math.max(0, new Date(post.urgentExpiresAt).getTime() - Date.now()); }
  return r;
}

async function extendUrgent(userId, postId, extraDuration) {
  if (!PRICE_MAP[extraDuration]) throw new ApiError(400, '不支持的加急时长');
  const cost = PRICE_MAP[extraDuration];
  return prisma.$transaction(async (tx) => {
    const post = await tx.post.findUnique({ where: { id: postId } });
    if (!post) throw new ApiError(404, '帖子不存在');
    if (post.userId !== userId) throw new ApiError(403, '无权操作');
    if (post.urgentStatus !== 'active') throw new ApiError(400, '仅加急中的帖子可追加');
    if (new Date(post.urgentExpiresAt) < new Date()) throw new ApiError(400, '已过期，请重新申请');
    const user = await tx.user.findUnique({ where: { id: userId } });
    const available = user.totalPoints - user.frozenPoints;
    if (available < cost) throw new ApiError(400, '积分不足');
    const newExpiresAt = new Date(post.urgentExpiresAt.getTime() + extraDuration * 60 * 60 * 1000);
    await tx.post.update({ where: { id: postId }, data: { urgentExpiresAt: newExpiresAt, urgentPointsCost: { increment: cost } } });
    await tx.user.update({ where: { id: userId }, data: { frozenPoints: { increment: cost } } });
    return { postId, newExpiresAt, extraCost: cost };
  });
}

async function getActiveUrgentPosts() {
  return prisma.post.findMany({
    where: { isUrgent: true, urgentStatus: 'active', urgentExpiresAt: { gt: new Date() }, status: 'active' },
    orderBy: { urgentExpiresAt: 'asc' }, take: MAX_URGENT_POSTS,
    include: { user: { select: { id: true, nickname: true, avatarUrl: true, posterCredit: true, role: true } }, _count: { select: { orders: true } } },
  });
}

async function expireExpiredUrgentPosts() {
  const result = await prisma.post.updateMany({
    where: { isUrgent: true, urgentStatus: 'active', urgentExpiresAt: { lte: new Date() } },
    data: { urgentStatus: 'expired', isUrgent: false },
  });
  return result.count;
}

async function adminGetList(params) {
  const { status, page: rawPage, pageSize: rawSize } = params;
  const page = Number(rawPage) || 1;
  const pageSize = Number(rawSize) || 20;
  const where = { urgentStatus: { not: 'none' } };
  if (status && status !== 'all') where.urgentStatus = status;
  const [list, total] = await Promise.all([
    prisma.post.findMany({
      where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, description: true, isUrgent: true, urgentStatus: true, urgentExpiresAt: true, urgentPointsCost: true, urgentRejectReason: true, createdAt: true, user: { select: { id: true, nickname: true, avatarUrl: true } } },
    }),
    prisma.post.count({ where }),
  ]);
  return { list, total, page, pageSize };
}

module.exports = { applyUrgent, approveUrgent, rejectUrgent, getUrgentStatus, extendUrgent, getActiveUrgentPosts, expireExpiredUrgentPosts, adminGetList };
