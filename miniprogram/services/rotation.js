/**
 * 首页轮播广告 API（公开接口，无需登录）
 */
const { get } = require('../utils/request');

const rotationApi = {
  /** 当前在投的轮播广告 */
  getActive: () => get('/rotation/active', {}, { needAuth: false, silent:true, timeout:5000 }),

  /** 记录一次点击（后端记统计用，失败不影响展示） */
  recordClick: (id) => get(`/rotation/${id}/stats`, {}, { needAuth: false, silent: true }),
};

module.exports = rotationApi;
