/**
 * 运维管理员服务层
 * 独立于管理员和商家，使用独立的 Operator 表和 JWT secret
 * 运营数据和方法将随 Phase2/Phase3 扩展
 */
const prisma = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { ApiError } = require('../utils/response');

// ========== 认证 ==========

/**
 * 运维管理员登录
 */
async function login(username, password) {
  const op = await prisma.operator.findUnique({
    where: { username },
  });

  if (!op) {
    throw new ApiError(401, '用户名或密码错误');
  }

  if (op.status === 0) {
    throw new ApiError(403, '账号已被禁用');
  }

  const isMatch = await bcrypt.compare(password, op.password);
  if (!isMatch) {
    throw new ApiError(401, '用户名或密码错误');
  }

  // 签发运维 JWT（使用独立 secret）
  const token = jwt.sign(
    {
      operatorId: op.id,
      username: op.username,
      role: 'operator',
    },
    config.operator.jwtSecret,
    { expiresIn: config.operator.jwtExpiresIn || '12h' }
  );

  // 更新最后登录时间
  await prisma.operator.update({
    where: { id: op.id },
    data: { lastLoginAt: new Date() },
  });

  // 记录操作日志
  await createLog(op.id, 'login', null, null, `${op.username} 登录系统`);

  return {
    token,
    operator: {
      id: op.id,
      username: op.username,
      nickname: op.nickname,
      lastLoginAt: op.lastLoginAt,
    },
  };
}

/**
 * 获取运维管理员个人信息
 */
async function getProfile(operatorId) {
  const op = await prisma.operator.findUnique({
    where: { id: operatorId },
    select: {
      id: true,
      username: true,
      nickname: true,
      status: true,
      lastLoginAt: true,
      createdAt: true,
    },
  });
  if (!op) throw new ApiError(404, '运维管理员不存在');
  return op;
}

// ========== 初始化 ==========

/**
 * 确保默认运维管理员账号存在（yunwei001 ~ yunwei005）
 * 仅在数据库中无任何运维管理员时创建
 * 密码统一使用环境变量 OPERATOR_DEFAULT_PASSWORD，默认 LLbao1314
 */
async function ensureDefaultOperators() {
  const count = await prisma.operator.count();
  if (count === 0) {
    const defaultPwd = process.env.OPERATOR_DEFAULT_PASSWORD || 'LLbao1314';
    const hashedPassword = await bcrypt.hash(defaultPwd, 10);

    const operators = [];
    for (let i = 1; i <= 5; i++) {
      const username = 'yunwei' + String(i).padStart(3, '0');
      operators.push({
        username,
        password: hashedPassword,
        nickname: '运维' + i,
      });
    }

    for (const op of operators) {
      await prisma.operator.create({ data: op });
    }
    console.log('✅ 已创建 5 个默认运维管理员账号 (yunwei001~yunwei005)');
  }
}

// ========== 操作日志 ==========

/**
 * 创建操作日志
 */
async function createLog(operatorId, action, targetType, targetId, detail) {
  try {
    await prisma.operationLog.create({
      data: {
        operatorId: operatorId || null,
        action,
        targetType: targetType || null,
        targetId: targetId || null,
        detail: typeof detail === 'object' ? JSON.stringify(detail) : (detail || null),
      },
    });
  } catch (err) {
    console.error('记录运维操作日志失败:', err.message);
  }
}

/**
 * 获取操作日志列表
 */
async function getLogs({ page = 1, pageSize = 20, action, targetType }) {
  const where = {};
  if (action) where.action = action;
  if (targetType) where.targetType = targetType;

  const [list, total] = await Promise.all([
    prisma.operationLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        operator: {
          select: { id: true, username: true, nickname: true },
        },
      },
    }),
    prisma.operationLog.count({ where }),
  ]);

  return { list, total };
}

// ========== Dashboard 运营数据 ==========

/**
 * 获取运营概览数据
 * 这些数据在 Phase2/Phase3 扩展后会增加轮播和加急相关数据
 */
async function getDashboard() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    totalUsers,
    todayUsers,
    totalPosts,
    activePosts,
    totalOrders,
    completedOrders,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: today } } }),
    prisma.post.count(),
    prisma.post.count({ where: { status: 'active' } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: 'selected' } }),
  ]);

  return {
    totalUsers,
    todayUsers,
    totalPosts,
    activePosts,
    totalOrders,
    completedOrders,
  };
}

module.exports = {
  ensureDefaultOperators,
  login,
  getProfile,
  createLog,
  getLogs,
  getDashboard,
};
