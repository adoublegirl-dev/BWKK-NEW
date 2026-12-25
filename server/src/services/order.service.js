/**
 * 接单业务逻辑
 */
const prisma = require('../config/database');
const contentSecurity = require('./content-security.service');
const voucherService = require('./voucher.service');
const { ApiError } = require('../utils/response');
const fs = require('fs');
const path = require('path');

// 每人同时最多接单数
const MAX_ACTIVE_ORDERS = 3;

/**
 * 接单
 */
const acceptOrder = async (userId, { postId }) => {
  // 查找帖子
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: { user: true },
  });

  if (!post) throw new ApiError(404, '帖子不存在');
  if (post.status !== 'active') throw new ApiError(400, '帖子不在接单状态');
  if (post.userId === userId) throw new ApiError(400, '不能接自己的单');

  // 检查是否过期
  if (new Date(post.deadline) < new Date()) {
    throw new ApiError(400, '帖子已过期');
  }

  // 检查用户信用状态
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (user.creditStatus === 'frozen') {
    throw new ApiError(403, '您的账户已被冻结，无法接单');
  }

  // 检查是否已接过此单
  const existingOrder = await prisma.order.findUnique({
    where: {
      postId_userId: { postId, userId },
    },
  });
  if (existingOrder) throw new ApiError(400, '您已接过此单');

  // 检查接单上限
  const activeOrders = await prisma.order.count({
    where: {
      userId,
      status: { in: ['accepted', 'submitted'] },
    },
  });
  if (activeOrders >= MAX_ACTIVE_ORDERS) {
    throw new ApiError(400, `最多同时接${MAX_ACTIVE_ORDERS}单，请先完成已有任务`);
  }

  // 创建接单
  const order = await prisma.order.create({
    data: { postId, userId, status: 'accepted' },
  });

  // 更新帖子接单人数
  await prisma.post.update({
    where: { id: postId },
    data: { orderCount: { increment: 1 } },
  });

  return order;
};

/**
 * 提交任务
 */
const submitTask = async (userId, orderId, { description, images }) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { post: true },
  });

  if (!order) throw new ApiError(404, '订单不存在');
  if (order.userId !== userId) throw new ApiError(403, '无权操作此订单');
  if (order.status !== 'accepted') throw new ApiError(400, '订单状态不允许提交');

  // 检查帖子是否过期
  if (new Date(order.post.deadline) < new Date()) {
    throw new ApiError(400, '任务已截止，无法提交');
  }

  // 参数校验
  if (!description && (!images || JSON.parse(images).length === 0)) {
    throw new ApiError(400, '请至少提供文字描述或图片');
  }

  if (description && description.length > 100) {
    throw new ApiError(400, '文字描述不能超过100字');
  }

  if (images) {
    const imageList = JSON.parse(images);
    if (imageList.length > 5) {
      throw new ApiError(400, '最多上传5张图片');
    }
  }

  // 内容安全审核 - 文本
  if (description) {
    const moderation = await contentSecurity.moderateText(description, { userId });
    if (!moderation.pass) {
      throw new ApiError(400, moderation.reason || '内容包含违规信息');
    }
  }

  // 内容安全审核 - 图片
  if (images) {
    const imageList = JSON.parse(images);
    for (const imgUrl of imageList) {
      // 读取图片文件转 base64 审核（腾讯云无法下载我们服务器的图片）
      let imgOptions = { userId };
      try {
        const imgFilePath = path.join(__dirname, '..', '..', 'uploads', 'avatars', imgUrl.split('/').pop());
        const imgBuffer = await fs.promises.readFile(imgFilePath);
        imgOptions.fileBase64 = imgBuffer.toString('base64');
      } catch (readErr) {
        console.warn('[ContentSecurity] 读取图片失败，使用URL方式:', readErr.message);
      }
      const imgModeration = await contentSecurity.moderateImage(imgUrl, imgOptions);
      if (!imgModeration.pass) {
        throw new ApiError(400, imgModeration.reason || '图片包含违规内容');
      }
    }
  }

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: {
      status: 'submitted',
      description,
      images,
      submittedAt: new Date(),
    },
  });

  return updated;
};

/**
 * 确认选中接单人（发单人操作）
 * 使用数据库事务保证原子性：积分结算、订单状态变更、帖子完成要么全部成功，要么全部回滚
 */
const confirmOrder = async (posterId, orderId) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { post: true },
  });

  if (!order) throw new ApiError(404, '订单不存在');
  if (order.post.userId !== posterId) throw new ApiError(403, '只有发单人可以确认选中');
  if (order.status !== 'submitted') throw new ApiError(400, '只能确认已提交任务的接单');
  if (order.post.status !== 'active') throw new ApiError(400, '帖子状态不允许操作');

  const post = order.post;

  // 使用事务保证原子性
  await prisma.$transaction(async (tx) => {
    // 1. 积分结算：将悬赏积分转给接单人
    if (post.rewardType === 'points' && post.rewardAmount > 0) {
      // 查找冻结交易记录
      const freezeTx = await tx.transaction.findFirst({
        where: { userId: posterId, relatedPostId: post.id, type: 'freeze' },
      });
      if (!freezeTx) {
        throw new ApiError(500, '未找到冻结交易记录，无法结算');
      }
      const frozenAmount = freezeTx.amount;

      // 计算补偿
      const compensatePerPerson = post.compensateRate > 0
        ? Math.ceil(post.rewardAmount * post.compensateRate / 100)
        : 0;
      const maxCompensate = post.maxCompensateCount || 0;

      // 发单人：解冻全部冻结积分
      await tx.user.update({
        where: { id: posterId },
        data: { frozenPoints: { decrement: frozenAmount } },
      });

      // 接单人：增加悬赏积分
      const toUser = await tx.user.update({
        where: { id: order.userId },
        data: { totalPoints: { increment: post.rewardAmount } },
      });

      // 发单人：扣除悬赏积分
      await tx.user.update({
        where: { id: posterId },
        data: { totalPoints: { decrement: post.rewardAmount } },
      });

      // 记录发单人支出
      const fromUserAfter = await tx.user.findUnique({ where: { id: posterId } });
      await tx.transaction.create({
        data: {
          userId: posterId,
          type: 'spend',
          amount: post.rewardAmount,
          beforeBalance: fromUserAfter.totalPoints + post.rewardAmount - fromUserAfter.frozenPoints,
          afterBalance: fromUserAfter.totalPoints - fromUserAfter.frozenPoints,
          paymentMode: 'points',
          relatedPostId: post.id,
          description: `结算支付 ${post.rewardAmount} 积分`,
        },
      });

      // 记录接单人收入
      await tx.transaction.create({
        data: {
          userId: order.userId,
          type: 'earn',
          amount: post.rewardAmount,
          beforeBalance: toUser.totalPoints - post.rewardAmount,
          afterBalance: toUser.totalPoints,
          paymentMode: 'points',
          relatedPostId: post.id,
          description: `完成任务获得 ${post.rewardAmount} 积分`,
        },
      });

      // 3. 驳回其他已提交的订单，并发放补偿
      const otherOrders = await tx.order.findMany({
        where: {
          postId: post.id,
          status: 'submitted',
          id: { not: orderId },
        },
      });

      let totalCompensation = 0;

      if (otherOrders.length > 0 && compensatePerPerson > 0 && maxCompensate > 0) {
        // 根据补偿模式选择获得补偿的用户
        let compensatedOrders = [];
        if (post.compensateMode === 'random') {
          const shuffled = [...otherOrders].sort(() => Math.random() - 0.5);
          compensatedOrders = shuffled.slice(0, maxCompensate);
        } else {
          // first_n: 按接单时间排序取前N名
          const sorted = [...otherOrders].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
          compensatedOrders = sorted.slice(0, maxCompensate);
        }

        for (const compOrder of compensatedOrders) {
          // 接单人增加补偿积分
          const compToUser = await tx.user.update({
            where: { id: compOrder.userId },
            data: { totalPoints: { increment: compensatePerPerson } },
          });
          totalCompensation += compensatePerPerson;

          // 发单人扣除补偿积分
          await tx.user.update({
            where: { id: posterId },
            data: { totalPoints: { decrement: compensatePerPerson } },
          });

          // 记录发单人补偿支出
          const compFromUser = await tx.user.findUnique({ where: { id: posterId } });
          await tx.transaction.create({
            data: {
              userId: posterId,
              type: 'spend',
              amount: compensatePerPerson,
              beforeBalance: compFromUser.totalPoints + compensatePerPerson - compFromUser.frozenPoints,
              afterBalance: compFromUser.totalPoints - compFromUser.frozenPoints,
              paymentMode: 'points',
              relatedPostId: post.id,
              description: `未选中补偿 ${compensatePerPerson} 积分`,
            },
          });

          // 记录接单人补偿收入
          await tx.transaction.create({
            data: {
              userId: compOrder.userId,
              type: 'compensate',
              amount: compensatePerPerson,
              beforeBalance: compToUser.totalPoints - compensatePerPerson,
              afterBalance: compToUser.totalPoints,
              paymentMode: 'points',
              relatedPostId: post.id,
              description: `未选中补偿 ${compensatePerPerson} 积分`,
            },
          });
        }
      }

      // 标记其他订单为rejected
      if (otherOrders.length > 0) {
        await tx.order.updateMany({
          where: {
            postId: post.id,
            status: 'submitted',
            id: { not: orderId },
          },
          data: { status: 'rejected' },
        });
      }

      // 退回未用的冻结积分（补偿预算中未发放的部分）
      const compensateFrozen = compensatePerPerson * maxCompensate;
      const refund = compensateFrozen - totalCompensation;
      if (refund > 0) {
        await tx.transaction.create({
          data: {
            userId: posterId,
            type: 'unfreeze',
            amount: refund,
            beforeBalance: 0,
            afterBalance: 0,
            paymentMode: 'points',
            relatedPostId: post.id,
            description: `帖子结算退回未用补偿预算 ${refund} 积分`,
          },
        });
      }
    } else {
      // 非积分奖励模式：标记其他订单为rejected
      const otherOrders = await tx.order.findMany({
        where: {
          postId: post.id,
          status: 'submitted',
          id: { not: orderId },
        },
      });
      if (otherOrders.length > 0) {
        await tx.order.updateMany({
          where: {
            postId: post.id,
            status: 'submitted',
            id: { not: orderId },
          },
          data: { status: 'rejected' },
        });
      }
    }

    // 2. 标记选中订单
    await tx.order.update({
      where: { id: orderId },
      data: { status: 'selected', selectedAt: new Date() },
    });

    // 如果是代金券奖励，分配代金券给选中用户
    if (post.rewardType === 'voucher' && post.voucherBatchId) {
      await voucherService.distributeVoucherToUser(post.voucherBatchId, order.userId, tx);
    }

    // 4. 驳回仍在accepted状态的订单
    await tx.order.updateMany({
      where: {
        postId: post.id,
        status: 'accepted',
      },
      data: { status: 'expired' },
    });

    // 5. 标记帖子完成
    await tx.post.update({
      where: { id: post.id },
      data: { status: 'completed' },
    });
  });

  return { success: true };
};

/**
 * 获取我的接单记录（含状态点信息）
 */
const getMyOrders = async (userId, { page = 1, pageSize = 20, status } = {}) => {
  const where = { userId };
  if (status && status !== 'all') {
    where.status = status;
  }

  const [list, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        post: {
          select: {
            id: true, title: true, description: true, rewardAmount: true,
            deadline: true, status: true, locationName: true, updatedAt: true,
          },
        },
      },
    }),
    prisma.order.count({ where }),
  ]);

  // 接单人角标只看帖子是否有结果：帖子已完成并关闭后，选中/未选中/失效都会提示
  const listWithDot = list.map(order => {
    const isResult = order.post?.status === 'completed'
      && ['selected', 'rejected', 'expired'].includes(order.status);
    const resultAt = order.selectedAt || order.post?.updatedAt;
    const resultUnread = isResult && (!order.lastViewedAt || (resultAt && order.lastViewedAt < resultAt));
    let dotColor = null;
    if (order.status === 'submitted') {
      dotColor = 'blue';
    } else if (isResult) {
      dotColor = resultUnread ? 'green' : 'gray';
    }
    return {
      ...order,
      dotColor,
      resultUnread,
    };
  });

  const hasRedDot = listWithDot.some(o => o.resultUnread);

  return { list: listWithDot, total, page, pageSize, hasRedDot };
};

/**
 * 标记订单已查看（接单人视角）
 */
const viewOrder = async (userId, orderId) => {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new ApiError(404, '订单不存在');
  if (order.userId !== userId) throw new ApiError(403, '无权操作');

  await prisma.order.update({
    where: { id: orderId },
    data: { lastViewedAt: new Date() },
  });

  return { success: true };
};

/**
 * 获取订单相关 badge 信息（红点/未读数）
 */
const getOrderBadges = async (userId) => {
  // 只统计“我接的单对应的帖子已经有结果并关闭”的未读订单
  const orders = await prisma.order.findMany({
    where: {
      userId,
      status: { in: ['selected', 'rejected', 'expired'] },
      post: { status: 'completed' },
    },
    select: {
      selectedAt: true,
      lastViewedAt: true,
      post: { select: { updatedAt: true } },
    },
  });

  const resultCount = orders.filter(order => {
    const resultAt = order.selectedAt || order.post?.updatedAt;
    return !order.lastViewedAt || (resultAt && order.lastViewedAt < resultAt);
  }).length;

  return {
    hasRedDot: resultCount > 0,
    resultCount,
    // 兼容旧版客户端字段
    activeCount: 0,
    newSelectedCount: resultCount,
  };
};

/**
 * 获取帖子的所有提交（发单人视角）
 */
const getSubmissions = async (posterId, postId) => {
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (!post) throw new ApiError(404, '帖子不存在');
  if (post.userId !== posterId) throw new ApiError(403, '只有发单人可以查看提交');

  const orders = await prisma.order.findMany({
    where: { postId, status: { in: ['submitted', 'selected', 'rejected'] } },
    include: {
      user: {
        select: { id: true, nickname: true, avatarUrl: true, doerCredit: true },
      },
    },
    orderBy: { submittedAt: 'desc' },
  });

  return orders.map(order => ({
    id: order.id,
    status: order.status,
    description: order.description,
    images: order.images,
    submittedAt: order.submittedAt,
    selectedAt: order.selectedAt,
    user: order.user,
  }));
};

module.exports = {
  acceptOrder,
  submitTask,
  confirmOrder,
  getMyOrders,
  getSubmissions,
  viewOrder,
  getOrderBadges,
};
