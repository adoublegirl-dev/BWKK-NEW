import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/login/Login.vue'),
    meta: { title: '管理员登录' },
  },
  {
    path: '/',
    component: () => import('../layout/AdminLayout.vue'),
    redirect: '/dashboard',
    children: [
      // ========== 管理员功能 ==========
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('../views/dashboard/Dashboard.vue'),
        meta: { title: '数据概览', icon: 'Odometer' },
      },
      {
        path: 'users',
        name: 'UserList',
        component: () => import('../views/user/UserList.vue'),
        meta: { title: '用户管理', icon: 'User' },
      },
      {
        path: 'users/:id',
        name: 'UserDetail',
        component: () => import('../views/user/UserDetail.vue'),
        meta: { title: '用户详情', hidden: true },
      },
      {
        path: 'posts',
        name: 'PostList',
        component: () => import('../views/post/PostList.vue'),
        meta: { title: '帖子管理', icon: 'Document' },
      },
      {
        path: 'posts/:id',
        name: 'PostDetail',
        component: () => import('../views/post/PostDetail.vue'),
        meta: { title: '帖子详情', hidden: true },
      },
      {
        path: 'orders',
        name: 'OrderList',
        component: () => import('../views/order/OrderList.vue'),
        meta: { title: '订单管理', icon: 'List' },
      },
      {
        path: 'orders/:id',
        name: 'OrderDetail',
        component: () => import('../views/order/OrderDetail.vue'),
        meta: { title: '订单详情', hidden: true },
      },
      {
        path: 'transactions',
        name: 'TransactionList',
        component: () => import('../views/transaction/TransactionList.vue'),
        meta: { title: '交易记录', icon: 'Money' },
      },
      {
        path: 'credit-records',
        name: 'CreditList',
        component: () => import('../views/credit/CreditList.vue'),
        meta: { title: '信用记录', icon: 'Trophy' },
      },
      {
        path: 'logs',
        name: 'LogList',
        component: () => import('../views/log/LogList.vue'),
        meta: { title: '操作日志', icon: 'Notebook' },
      },
      // ========== 积分商城管理 ==========
      {
        path: 'categories',
        name: 'CategoryList',
        component: () => import('../views/category/CategoryList.vue'),
        meta: { title: '分类管理', icon: 'Menu' },
      },
      {
        path: 'products',
        name: 'ProductList',
        component: () => import('../views/product/ProductList.vue'),
        meta: { title: '商品管理', icon: 'Goods' },
      },
      {
        path: 'vouchers',
        name: 'VoucherList',
        component: () => import('../views/voucher/VoucherList.vue'),
        meta: { title: '代金券管理', icon: 'Ticket' },
      },
      {
        path: 'recharge',
        name: 'Recharge',
        component: () => import('../views/points/Recharge.vue'),
        meta: { title: '积分充值', icon: 'Coin' }
      },
      {
        path: 'recharge-logs',
        name: 'RechargeLogs',
        component: () => import('../views/points/RechargeLog.vue'),
        meta: { title: '充值记录', hidden: true }
      },
      {
        path: 'points-adjust',
        name: 'PointsAdjust',
        component: () => import('../views/points/PointsAdjust.vue'),
        meta: { title: '积分调整', icon: 'Coin' },
      },
      {
        path: 'merchants',
        name: 'MerchantList',
        component: () => import('../views/merchant/MerchantList.vue'),
        meta: { title: '商家管理', icon: 'Shop' },
      },
      // ========== 运维管理员功能 ==========
      {
        path: 'operator/dashboard',
        name: 'OperatorDashboard',
        component: () => import('../views/operator/Dashboard.vue'),
        meta: { title: '运维概览', icon: 'Monitor', role: 'operator' },
      },
      {
        path: 'operator/logs',
        name: 'OperatorLogs',
        component: () => import('../views/operator/Logs.vue'),
        meta: { title: '运维日志', icon: 'List', role: 'operator' },
      },
      {
        path: 'operator/rotation-review',
        name: 'RotationReview',
        component: () => import('../views/operator/RotationReview.vue'),
        meta: { title: '轮播审核', icon: 'Pictures', role: 'operator' },
      },
      {
        path: 'operator/urgent-review',
        name: 'UrgentReview',
        component: () => import('../views/operator/UrgentReview.vue'),
        meta: { title: '加急审核', icon: 'Lightning', role: 'operator' },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory('/admin'),
  routes,
})

// 路由守卫 - 同时检查admin_token和operator_token
router.beforeEach((to, from, next) => {
  document.title = to.meta.title ? `${to.meta.title} - 帮我看看管理后台` : '帮我看看管理后台'
  const adminToken = localStorage.getItem('admin_token')
  const operatorToken = localStorage.getItem('operator_token')
  const hasToken = adminToken || operatorToken
  if (to.path !== '/login' && !hasToken) {
    next('/login')
  } else if (to.path === '/login' && hasToken) {
    next('/dashboard')
  } else {
    next()
  }
})

export default router
