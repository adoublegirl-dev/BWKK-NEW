const express = require('express');
const router = express.Router();
const urgentController = require('../controllers/urgent.controller');
const { authMiddleware } = require('../middleware/auth');

// 公开接口
router.get('/active', urgentController.getActive);

// 需要登录
router.post('/:id/apply', authMiddleware, urgentController.apply);
router.get('/:id/status', authMiddleware, urgentController.getStatus);
router.post('/:id/extend', authMiddleware, urgentController.extend);

// 运维管理员接口
const { operatorAuth } = require('../middleware/operator-auth');
router.get('/admin/list', operatorAuth, urgentController.adminGetList);
router.post('/admin/:postId/approve', operatorAuth, urgentController.adminApprove);
router.post('/admin/:postId/reject', operatorAuth, urgentController.adminReject);

module.exports = router;
