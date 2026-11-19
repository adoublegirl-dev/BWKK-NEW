const express = require('express');
const router = express.Router();
const rotationCtrl = require('../controllers/rotation.controller');

// 获取首页活跃轮播广告（公开接口，任何人都可以访问）
router.get('/active', rotationCtrl.getActiveAdsPublic);

// 记录点击（公开接口）
router.get('/:id/stats', rotationCtrl.recordClick);

module.exports = router;
