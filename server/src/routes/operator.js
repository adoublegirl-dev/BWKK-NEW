const express = require('express');
const router = express.Router();
const { operatorAuth } = require('../middleware/operator-auth');
const ctrl = require('../controllers/operator.controller');

// ========== 运维管理员认证 ==========

// 登录（无需认证，控制器内已通过 checkLoginLock 防暴力破解）
router.post('/auth/login', ctrl.login);

// 以下路由需要运维管理员 JWT 认证
router.use(operatorAuth);

// 个人信息
router.get('/profile', ctrl.profile);

// 运营数据概览
router.get('/dashboard', ctrl.dashboard);

// 操作日志查询
router.get('/logs', ctrl.getLogs);

// ========== 轮播广告审核 ==========
const rotationCtrl = require('../controllers/rotation.controller');

router.get('/rotation/list', rotationCtrl.adminGetList);
router.post('/rotation/:id/approve', rotationCtrl.adminApprove);
router.post('/rotation/:id/reject', rotationCtrl.adminReject);
router.post('/rotation/:id/force-offline', rotationCtrl.adminForceOffline);

// ========== 加急帖审核 ==========
const urgentCtrl = require('../controllers/urgent.controller');

router.get('/urgent/list', urgentCtrl.adminGetList);
router.post('/urgent/:postId/approve', urgentCtrl.adminApprove);
router.post('/urgent/:postId/reject', urgentCtrl.adminReject);

module.exports = router;
