import request from '@/utils/request'

// 申请加急
export const applyUrgent = (postId, duration) => {
  return request.post(`/posts/${postId}/urgent/apply`, { duration })
}

// 查看加急状态
export const getUrgentStatus = (postId) => {
  return request.get(`/posts/${postId}/urgent/status`)
}

// 追加加急时长
export const extendUrgent = (postId, extraDuration) => {
  return request.post(`/posts/${postId}/urgent/extend`, { extraDuration })
}

// 获取有效加急帖列表
export const getActiveUrgentPosts = () => {
  return request.get('/posts/urgent/active', { inlineError: true })
}
