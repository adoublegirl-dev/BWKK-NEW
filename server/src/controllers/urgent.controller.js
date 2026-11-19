const urgentService = require('../services/urgent.service');
const { success } = require('../utils/response');

async function apply(req, res, next) {
  try { const data = await urgentService.applyUrgent(req.user.id, req.params.id, parseInt(req.body.duration)); success(res, data, '加急申请已提交', 201); }
  catch (err) { next(err); }
}
async function getStatus(req, res, next) {
  try { const data = await urgentService.getUrgentStatus(req.user.id, req.params.id); success(res, data); }
  catch (err) { next(err); }
}
async function extend(req, res, next) {
  try { const data = await urgentService.extendUrgent(req.user.id, req.params.id, parseInt(req.body.duration)); success(res, data, '加急时长已追加'); }
  catch (err) { next(err); }
}
async function getActive(req, res, next) {
  try { const data = await urgentService.getActiveUrgentPosts(); success(res, data); }
  catch (err) { next(err); }
}
async function adminGetList(req, res, next) {
  try { const data = await urgentService.adminGetList(req.query); success(res, data); }
  catch (err) { next(err); }
}
async function adminApprove(req, res, next) {
  try { await urgentService.approveUrgent(req.operator?.operatorId, req.params.postId); success(res, null, '加急审核通过'); }
  catch (err) { next(err); }
}
async function adminReject(req, res, next) {
  try { await urgentService.rejectUrgent(req.operator?.operatorId, req.params.postId, req.body.reason); success(res, null, '已拒绝'); }
  catch (err) { next(err); }
}

module.exports = { apply, getStatus, extend, getActive, adminGetList, adminApprove, adminReject };
