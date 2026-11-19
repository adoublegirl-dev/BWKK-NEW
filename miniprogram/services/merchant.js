/**
 * 商家相关 API
 * 走 /merchant/* 这套轻量入口，复用用户 JWT + 商家角色校验
 * 后端会查数据库确认 user.role === 'merchant'
 */
const { get, post } = require('../utils/request');

const merchantApi = {
  /** 商家信息（含 role、merchantName、merchantDesc、可用积分） */
  getProfile: () => get('/merchant/profile'),

  /** 我的代金券批次 */
  getBatches: (params) => get('/merchant/voucher-batches', params),

  /** 批次可用数量 */
  getBatchAvailableQuantities: (params) => get('/merchant/voucher-batches/available-quantities', params),

  /** 核销历史 params: { page, pageSize } */
  getRedeemHistory: (params) => get('/merchant/vouchers/redeem-history', params),

  /** 查询兑换码详情 */
  queryVoucherByCode: (code) => get(`/merchant/vouchers/${encodeURIComponent(code)}/detail`),

  /** 核销代金券 */
  redeemVoucher: (redeemCode) => post('/merchant/vouchers/redeem', { redeemCode }),

  /** 当前在投的轮播广告 */
  getActiveRotation: () => get('/merchant/rotation/active'),
};

module.exports = merchantApi;
