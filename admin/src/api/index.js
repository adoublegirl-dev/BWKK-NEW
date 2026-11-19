import axios from 'axios'
import { ElMessage } from 'element-plus'
import router from '../router'

const request = axios.create({
  baseURL: '/api/admin',
  timeout: 15000,
})

// 请求拦截器 - 注入 token
request.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('admin_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// 响应拦截器 - 统一错误处理
request.interceptors.response.use(
  (response) => {
    const res = response.data
    // 接受所有 2xx 状态码（200, 201 等）
    if (res.code !== 200 && !(res.code >= 200 && res.code < 300)) {
      ElMessage.error(res.message || '请求失败')
      // token 过期或无效
      if (res.code === 401) {
        localStorage.removeItem('admin_token')
        router.push('/login')
      }
      return Promise.reject(new Error(res.message))
    }
    return res
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('admin_token')
      router.push('/login')
      ElMessage.error('认证已过期，请重新登录')
    } else {
      ElMessage.error(error.response?.data?.message || '网络请求失败')
    }
    return Promise.reject(error)
  }
)

export default request

// ========== 运维API客户端 ==========
const operatorRequest = axios.create({
  baseURL: '/api/operator',
  timeout: 15000,
})

operatorRequest.interceptors.request.use(
  (config) => {
    // 优先用 operator_token，没有则用 admin_token（管理员兼容）
    const token = localStorage.getItem('operator_token')
    const adminToken = localStorage.getItem('admin_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    } else if (adminToken) {
      config.headers.Authorization = `Bearer ${adminToken}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

operatorRequest.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res.code >= 200 && res.code < 300) {
      return res
    }
    ElMessage.error(res.message || '请求失败')
    return Promise.reject(new Error(res.message || '请求失败'))
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('operator_token')
      localStorage.removeItem('operator_info')
      router.push('/login')
    } else {
      ElMessage.error(error.message || '网络错误')
    }
    return Promise.reject(error)
  }
)

export { operatorRequest }
