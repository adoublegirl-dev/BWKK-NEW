const express = require('express');
const router = express.Router();
const { authMiddleware, optionalAuth } = require('../middleware/auth');
const { postLimiter } = require('../middleware/rate-limiter');
const postController = require('../controllers/post.controller');
const urgentCtrl = require('../controllers/urgent.controller');


/**
 * @route   GET    /api/posts              帖子列表（公开）
 * @route   GET    /api/posts/my-posts     我的帖子（需登录）
 * @route   GET    /api/posts/:id          帖子详情（公开/可选登录）
 * @route   POST   /api/posts              发布帖子（需登录+限流）
 * @route   PUT    /api/posts/:id          更新帖子（需登录）
 * @route   DELETE /api/posts/:id          删除帖子（需登录）
 */
router.get('/', postController.getPosts);
router.get('/my-posts', authMiddleware, postController.getMyPosts);
router.get('/badges', authMiddleware, postController.getPostBadges);
router.post('/view-submissions/:id', authMiddleware, postController.viewSubmissions);
router.get('/:id', optionalAuth, postController.getPostDetail);
router.post('/', authMiddleware, postLimiter, postController.createPost);
router.put('/:id', authMiddleware, postController.updatePost);
router.delete('/:id', authMiddleware, postController.deletePost);


// 加急帖
router.post('/:id/urgent/apply', authMiddleware, urgentCtrl.apply);
router.get('/:id/urgent/status', authMiddleware, urgentCtrl.getStatus);
router.post('/:id/urgent/extend', authMiddleware, urgentCtrl.extend);
router.get('/urgent/active', urgentCtrl.getActive);

module.exports = router;
