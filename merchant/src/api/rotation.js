import request from './index'

// ========== 轮播广告管理 ==========

// 获取轮播列表
export const getRotationList = (params) => request.get('/rotation/list', { params })

// 创建轮播广告
export const createRotation = (data) => request.post('/rotation/create', data)

// 更新轮播广告
export const updateRotation = (id, data) => request.put(`/rotation/${id}`, data)

// 下架轮播广告
export const offlineRotation = (id) => request.post(`/rotation/${id}/offline`)

// 获取轮播详情
export const getRotationDetail = (id) => request.get(`/rotation/${id}/detail`)
