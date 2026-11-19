/**
 * 运维管理员 JWT 认证中间件
 * 独立于管理员和商家，使用 operator JWT secret
 * v2: 兼容 admin 和 operator 两种令牌（管理员权限最大）
 */
const jwt = require('jsonwebtoken');
const config = require('../config');
const { ApiError } = require('../utils/response');

/**
 * 运维管理员 JWT 认证（兼容 admin 令牌）
 * 优先验证 operator JWT，失败后尝试 admin JWT
 */
const operatorAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, '未提供认证令牌'));
    }

    const token = authHeader.substring(7);
    let operatorInfo = null;
    let adminInfo = null;

    // 尝试 operator JWT
    try {
      const decoded = jwt.verify(token, config.operator.jwtSecret);
      if (decoded.operatorId !== undefined) {
        operatorInfo = {
          operatorId: decoded.operatorId,
          username: decoded.username,
          role: decoded.role,
        };
      }
    } catch (_) { /* 不是 operator JWT，继续尝试 admin JWT */ }

    // 如果 operator 验证失败，尝试 admin JWT
    if (!operatorInfo) {
      try {
        const decoded = jwt.verify(token, config.admin.jwtSecret);
        if (decoded.adminId !== undefined) {
          adminInfo = {
            id: decoded.adminId,
            username: decoded.username,
            role: decoded.role,
          };
          // admin 身份映射到 req.operator，使其能访问 operator 路由
          // operatorId 设为 null，因为 adminId 不是 Operator 表的外键
          operatorInfo = {
            operatorId: null,
            username: decoded.username,
            role: decoded.role || 'admin',
          };
        }
      } catch (_) {
        return next(new ApiError(403, '无效的认证令牌'));
      }
    }

    if (!operatorInfo) {
      return next(new ApiError(403, '非管理员或运维管理员令牌'));
    }

    req.operator = operatorInfo;
    if (adminInfo) req.admin = adminInfo;

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new ApiError(401, '令牌已过期，请重新登录'));
    }
    if (error.name === 'JsonWebTokenError') {
      return next(new ApiError(401, '无效的认证令牌'));
    }
    next(error);
  }
};

module.exports = { operatorAuth };
