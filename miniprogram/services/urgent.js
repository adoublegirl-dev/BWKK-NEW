/**
 * 帖子加急 API
 */
const { get, post } = require('../utils/request');

/** 加急时长与价格（和后端 PRICE_MAP 保持一致） */
const URGENT_OPTIONS = [
  { duration: 6, label: '6 小时', cost: 50 },
  { duration: 12, label: '12 小时', cost: 80 },
  { duration: 24, label: '24 小时', cost: 120 },
  { duration: 48, label: '48 小时', cost: 200, originalCost: 240 },
];

const urgentApi = {
  /** 申请加急 params: duration (6|12|24|48) */
  apply: (postId, duration) => post(`/posts/${postId}/urgent/apply`, { duration }),

  /** 查询自己帖子的加急状态 */
  getStatus: (postId) => get(`/posts/${postId}/urgent/status`),

  /** 追加加急时长（仅加急中的帖子） */
  extend: (postId, duration) => post(`/posts/${postId}/urgent/extend`, { duration }),

  /** 当前所有生效中的加急帖（公开） */
  getActivePosts: () => get('/posts/urgent/active', {}, { needAuth: false, silent:true }),

  URGENT_OPTIONS,
};

module.exports = urgentApi;
