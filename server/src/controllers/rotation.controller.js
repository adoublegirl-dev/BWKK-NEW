const rotationService = require('../services/rotation.service');
const { success } = require('../utils/response');

async function create(req, res, next) {
  try { const merchantId = req.merchant?.id || req.user?.id; const data = await rotationService.createRotation(merchantId, req.body); success(res, data, '轮播创建成功，等待审核', 201); }
  catch (err) { next(err); }
}
async function getList(req, res, next) {
  try { const merchantId = req.merchant?.id || req.user?.id; const data = await rotationService.getMerchantRotations(merchantId, req.query.status); success(res, data); }
  catch (err) { next(err); }
}
async function getActiveAds(req, res, next) {
  try { const merchantId = req.merchant?.id || req.user?.id; const data = await rotationService.getActiveAds(merchantId); success(res, data); }
  catch (err) { next(err); }
}

async function getActiveAdsPublic(req, res, next) {
  try {
    const data = await rotationService.getActiveAdsPublic();
    success(res, data);
  } catch (err) { next(err); }
}
async function update(req, res, next) {
  try { const merchantId = req.merchant?.id || req.user?.id; const data = await rotationService.updateRotation(req.params.id, merchantId, req.body); success(res, data, '更新成功'); }
  catch (err) { next(err); }
}
async function offline(req, res, next) {
  try { const merchantId = req.merchant?.id || req.user?.id; const data = await rotationService.offlineRotation(req.params.id, merchantId); success(res, data, '已下架'); }
  catch (err) { next(err); }
}
async function recordClick(req, res, next) {
  try { const data = await rotationService.recordClick(req.params.id); success(res, data); }
  catch (err) { next(err); }
}
async function adminGetList(req, res, next) {
  try { const data = await rotationService.adminGetList(req.query); success(res, data); }
  catch (err) { next(err); }
}
async function adminApprove(req, res, next) {
  try { const operatorId = req.operator?.operatorId; await rotationService.adminApprove(operatorId, req.params.id); success(res, null, '审核通过'); }
  catch (err) { next(err); }
}
async function adminReject(req, res, next) {
  try { const operatorId = req.operator?.operatorId; const { reason } = req.body; await rotationService.adminReject(operatorId, req.params.id, reason); success(res, null, '已拒绝'); }
  catch (err) { next(err); }
}
async function adminForceOffline(req, res, next) {
  try { const operatorId = req.operator?.operatorId; await rotationService.adminForceOffline(operatorId, req.params.id); success(res, null, '已强制下架'); }
  catch (err) { next(err); }
}


async function getDetail(req, res, next) {
  try {
    const merchantId = req.merchant?.id || req.user?.id;
    const data = await rotationService.getDetail(req.params.id, merchantId);
    success(res, data);
  } catch (err) { next(err); }
}

module.exports = {
  getDetail, create, getList, getActiveAds, getActiveAdsPublic, update, offline, recordClick, adminGetList, adminApprove, adminReject, adminForceOffline };
