import request from '@/utils/request'

// 获取积分明细
export const getPoints = params => {
  return request.get('/payments/transactions', { params })
}

// 获取信用分记录
export const getCredit = params => {
  return request.get('/users/credit', { params })
}

// 获取商城商品
export const getShopItems = () => {
  return request.get('/shop/products')
}