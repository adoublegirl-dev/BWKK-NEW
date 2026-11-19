

// 查询兑换码详情（扫码核销用）
async function queryVoucherByCode(req, res, next) {
  try {
    const redeemCode = req.params.redeemCode || req.params.code;
    if (!redeemCode) {
      return res.status(400).json({ code: 400, message: '缺少兑换码参数' });
    }
    const voucher = await voucherService.queryVoucherByCode(redeemCode);
    res.json({ code: 200, data: voucher });
  } catch (err) {
    next(err);
  }
}

module.exports = { queryVoucherByCode };
