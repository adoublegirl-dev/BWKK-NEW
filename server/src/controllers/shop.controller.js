/**
 * 积分商城控制器
 */
const shopService = require('../services/shop.service');
const voucherService = require('../services/voucher.service');
const categoryService = require('../services/category.service');
const { ApiError, success, successWithPagination } = require('../utils/response');

// ========== 用户端商品 ==========

async function getProducts(req, res, next) {
  try {
    const { page, pageSize, categoryId, keyword, sort } = req.query;
    const result = await shopService.getShopProducts({
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 20,
      categoryId: categoryId || undefined,
      keyword: keyword || undefined,
      sort: sort || 'latest',
    });
    successWithPagination(res, result.list, {
      total: result.total,
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 20,
    });
  } catch (err) {
    next(err);
  }
}

async function getProductDetail(req, res, next) {
  try {
    const data = await shopService.getProductById(req.params.id);
    success(res, data);
  } catch (err) {
    next(err);
  }
}

async function exchangeProduct(req, res, next) {
  try {
    const data = await shopService.exchangeProduct(req.user.id, req.params.id);
    success(res, data, '兑换成功', 201);
  } catch (err) {
    next(err);
  }
}

// ========== 用户端兑换记录 ==========

async function getExchangeRecords(req, res, next) {
  try {
    const { page, pageSize, type, status } = req.query;
    const result = await shopService.getExchangeRecords(req.user.id, {
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 20,
      type: type || undefined,
      status: status || undefined,
    });
    successWithPagination(res, result.list, {
      total: result.total,
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 20,
    });
  } catch (err) {
    next(err);
  }
}

// ========== 用户端代金券 ==========

async function getMyVouchers(req, res, next) {
  try {
    const { page, pageSize, status } = req.query;
    const result = await voucherService.getMyVouchers(req.user.id, {
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 20,
      status: status || undefined,
    });
    successWithPagination(res, result.list, {
      total: result.total,
      page: parseInt(page) || 1,
      pageSize: parseInt(pageSize) || 20,
    });
  } catch (err) {
    next(err);
  }
}

// ========== 用户端分类 ==========

async function getCategories(req, res, next) {
  try {
    const data = await categoryService.getCategoryTree();
    success(res, data);
  } catch (err) {
    next(err);
  }
}



// 查询代金券状态（用户端，只能查自己的代金券）
async function getVoucherStatus(req, res) {
  try {
    const { redeemCode } = req.params
    const userId = req.user?.userId
    
    if (!redeemCode || redeemCode.length < 8) {
      return res.status(400).json({ code: 400, message: '兑换码格式无效' })
    }
    
    const voucherService = require('../services/voucher.service')
    const voucher = await voucherService.queryVoucherByCode(redeemCode.toUpperCase())
    
    if (!voucher) {
      return res.status(404).json({ code: 404, message: '代金券不存在' })
    }
    
    // 只返回属于该用户的代金券（安全校验）
    if (userId && voucher.userId && voucher.userId !== userId) {
      return res.status(403).json({ code: 403, message: '无权查看此代金券' })
    }
    
    // 返回有限信息（不含商家内部数据）
    const result = {
      redeemCode: voucher.redeemCode,
      status: voucher.status,
      faceValue: voucher.faceValue,
      redeemedAt: voucher.redeemedAt,
      batch: voucher.batch ? {
        name: voucher.batch.name,
        faceValue: voucher.batch.faceValue,
      } : null
    }
    
    return res.json({ code: 200, data: result })
  } catch (e) {
    console.error('[Shop] getVoucherStatus error:', e)
    return res.status(500).json({ code: 500, message: '查询失败' })
  }
}



// 查询代金券状态（用户端，只能查自己的代金券）
async function getVoucherStatus(req, res) {
  try {
    const { redeemCode } = req.params
    const userId = req.user?.userId
    
    if (!redeemCode || redeemCode.length < 8) {
      return res.status(400).json({ code: 400, message: '兑换码格式无效' })
    }
    
    const voucherService = require('../services/voucher.service')
    const voucher = await voucherService.queryVoucherByCode(redeemCode.toUpperCase())
    
    if (!voucher) {
      return res.status(404).json({ code: 404, message: '代金券不存在' })
    }
    
    // 只返回属于该用户的代金券（安全校验）
    if (userId && voucher.userId && voucher.userId !== userId) {
      return res.status(403).json({ code: 403, message: '无权查看此代金券' })
    }
    
    // 返回有限信息（不含商家内部数据）
    const result = {
      redeemCode: voucher.redeemCode,
      status: voucher.status,
      faceValue: voucher.faceValue,
      redeemedAt: voucher.redeemedAt,
      batch: voucher.batch ? {
        name: voucher.batch.name,
        faceValue: voucher.batch.faceValue,
      } : null
    }
    
    return res.json({ code: 200, data: result })
  } catch (e) {
    console.error('[Shop] getVoucherStatus error:', e)
    return res.status(500).json({ code: 500, message: '查询失败' })
  }
}

module.exports = {
  getVoucherStatus,
  getVoucherStatus,
  getProducts,
  getProductDetail,
  exchangeProduct,
  getExchangeRecords,
  getMyVouchers,
  getCategories,
};
