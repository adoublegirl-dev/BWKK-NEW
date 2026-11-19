import { operatorRequest } from '../api'

// 统一响应已经由 operatorRequest 拦截器做了 res.data 解包

export function login(data) {
  return operatorRequest.post('/auth/login', data)
}

export function getProfile() {
  return operatorRequest.get('/profile')
}

export function getDashboard() {
  return operatorRequest.get('/dashboard')
}

export function getLogs(params) {
  return operatorRequest.get('/logs', { params })
}

// ========== 轮播广告审核 ==========

// 获取轮播广告审核列表
export function getRotationReviewList(params) {
  return operatorRequest.get('/rotation/list', { params })
}

// 审核通过
export function approveRotation(id) {
  return operatorRequest.post(`/rotation/${id}/approve`)
}

// 审核拒绝
export function rejectRotation(id) {
  return operatorRequest.post(`/rotation/${id}/reject`)
}

// 强制下架
export function forceOfflineRotation(id) {
  return operatorRequest.post(`/rotation/${id}/force-offline`)
}

// ========== 加急帖子审核 ==========

// 获取加急审核列表
export function getUrgentReviewList(params) {
  return operatorRequest.get('/urgent/list', { params })
}

// 审核通过加急
export function approveUrgent(postId) {
  return operatorRequest.post(`/urgent/${postId}/approve`)
}

// 审核拒绝加急
export function rejectUrgent(postId, reason) {
  return operatorRequest.post(`/urgent/${postId}/reject`, { reason })
}
