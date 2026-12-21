import request from '@/utils/request'

// 获取活跃轮播广告列表（首页轮播用）
export const getActiveRotations = () => {
  return request.get('/rotation/active', { inlineError: true, timeout: 5000 })
}
