/**
 * 接单相关 API
 */
const { get, post } = require('../utils/request');

const orderApi = {
  /**
   * 接单
   * @param {string} postId - 帖子ID
   */
  accept: (postId) => post('/orders', { postId }),

  /**
   * 获取我的接单记录
   */
  getMyOrders: (params) => get('/orders/my-orders', params),

  /**
   * 提交任务
   * @param {string} orderId - 订单ID
   * @param {Object} data - { images, description }
   */
  submitTask: (orderId, data) => post(`/orders/${orderId}/submit`, data),

  /**
   * 确认选中接单人（发单人操作，确认后积分结算给接单人）
   * @param {string} orderId - 订单ID
   */
  confirm: (orderId) => post(`/orders/${orderId}/confirm`),

  /**
   * 查看提交内容（发单人）
   * 后端路由是 GET /orders/submissions/:postId，注意是「先 submissions 再 id」
   * @param {string} postId - 帖子ID
   */
  getSubmissions: (postId) => get(`/orders/submissions/${postId}`),

  getBadges: () => get('/orders/badges', {}, { silent: true }),

  viewOrder: (orderId) => post(`/orders/${orderId}/view`, {}, { silent: true }),
};

module.exports = orderApi;
