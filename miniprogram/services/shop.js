/**
 * 积分商城 API
 */
const { get, post } = require('../utils/request');

const shopApi = {
  /** 商品分类树（无需登录） */
  getCategories: () => get('/shop/categories', {}, { needAuth: false }),

  /** 商品列表（可选登录） params: { page, pageSize, sort, keyword, categoryId } */
  getProducts: (params) => get('/shop/products', params, { needAuth: false }),

  /** 商品详情（可选登录） */
  getProductDetail: (id) => get(`/shop/products/${id}`, {}, { needAuth: false }),

  /** 兑换商品（需登录） */
  exchangeProduct: (id) => post(`/shop/products/${id}/exchange`),

  /** 我的兑换记录 params: { page, pageSize, type, status } */
  getExchangeRecords: (params) => get('/shop/exchange-records', params),

  /** 我的代金券 params: { page, pageSize, status } */
  getMyVouchers: (params) => get('/shop/my-vouchers', params),

  /** 查询代金券状态（轮询核销结果） */
  getVoucherStatus: (redeemCode) => get(`/shop/voucher/${redeemCode}`),
};

module.exports = shopApi;
