/**
 * 运维管理员控制器
 */
const operatorService = require('../services/operator.service');
const { success, successWithPagination, fail, ApiError } = require('../utils/response');
const { checkLoginLock, recordLoginFailure, recordLoginSuccess } = require('../middleware/login-security');

// ========== 认证 ==========

async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return fail(res, '请输入用户名和密码', 400);
    }

    // 检查登录锁定
    const clientIp = req.ip || req.connection.remoteAddress;
    const lockStatus = checkLoginLock('operator', username, clientIp);
    if (lockStatus.locked) {
      return fail(res, `账号已锁定，请${Math.ceil(lockStatus.remainingSeconds / 60)}分钟后再试`, 423);
    }

    try {
      const result = await operatorService.login(username, password);
      recordLoginSuccess('operator', username, clientIp);
      success(res, result, '登录成功');
    } catch (err) {
      const failResult = recordLoginFailure('operator', username, clientIp);
      if (failResult.locked) {
        return fail(res, '连续登录失败次数过多，账号已锁定15分钟', 423);
      }
      next(new ApiError(401, err.message + (failResult.attemptsLeft <= 3 ? `，还剩${failResult.attemptsLeft}次尝试机会` : '')));
    }
  } catch (err) {
    next(err);
  }
}

// ========== 个人信息 ==========

async function profile(req, res, next) {
  try {
    const operatorId = req.operator.operatorId;
    const data = await operatorService.getProfile(operatorId);
    success(res, data);
  } catch (err) {
    next(err);
  }
}

// ========== Dashboard ==========

async function dashboard(req, res, next) {
  try {
    const data = await operatorService.getDashboard();
    success(res, data);
  } catch (err) {
    next(err);
  }
}

// ========== 操作日志 ==========

async function getLogs(req, res, next) {
  try {
    const { page, pageSize, action, targetType } = req.query;
    const result = await operatorService.getLogs({
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 20,
      action: action || '',
      targetType: targetType || '',
    });
    successWithPagination(res, result.list, {
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 20,
      total: result.total,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  profile,
  dashboard,
  getLogs,
};
