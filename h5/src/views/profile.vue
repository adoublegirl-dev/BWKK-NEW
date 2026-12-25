<template>
  <DesktopProfile v-if="desktop" :user="userInfo" :avatar="avatarDisplay" :points="availablePoints" :unread="unreadSubmissions" :order-unread="orderResultCount" @logout="logout" @avatar-error="onAvatarError" />
  <div v-else class="profile-page">
    <div class="profile-header">
      <router-link to="/profile/edit" aria-label="编辑资料">
      <van-image round width="80" height="80" :src="avatarDisplay" fit="cover" @error="onAvatarError" />
      </router-link>
      <div class="user-name">{{ userInfo?.nickname || '未设置昵称' }}</div>
      <div class="user-id">ID: {{ userInfo?.id?.slice(-8) }}</div>
    </div>

    <van-cell-group inset class="stats-group">
      <van-grid :column-num="3" :border="false">
        <van-grid-item to="/points">
          <div class="stat-value">{{ availablePoints }}</div>
          <div class="stat-label">可用积分</div>
        </van-grid-item>
        <van-grid-item to="/credit">
          <div class="stat-value">{{ userInfo?.posterCredit }}</div>
          <div class="stat-label">发单信用</div>
        </van-grid-item>
        <van-grid-item to="/credit?type=doer">
          <div class="stat-value">{{ userInfo?.doerCredit }}</div>
          <div class="stat-label">接单信用</div>
        </van-grid-item>
      </van-grid>
    </van-cell-group>

    <div class="pc-menus">
      <van-cell-group inset class="menu-group">
        <van-cell title="编辑资料" icon="edit" is-link to="/profile/edit" />
        <van-cell title="我的发布" icon="orders-o" is-link to="/my/posts">
          <template #right-icon>
            <van-badge v-if="unreadSubmissions > 0" :content="unreadSubmissions" />
            <van-icon v-else name="arrow" />
          </template>
        </van-cell>
        <van-cell title="我的接单" icon="records" is-link to="/my/orders">
          <template #right-icon>
            <van-badge v-if="orderResultCount > 0" :content="orderResultCount" />
            <van-icon v-else name="arrow" />
          </template>
        </van-cell>
      </van-cell-group>
      <van-cell-group inset class="menu-group">
        <van-cell title="积分明细" icon="gold-coin-o" is-link to="/points" />
        <van-cell title="信用分" icon="certificate" is-link to="/credit" />
        <van-cell title="积分商城" icon="shop-o" is-link to="/shop" />
        <van-cell title="兑换记录" icon="exchange" is-link to="/my/exchanges" />
        <van-cell title="我的代金券" icon="coupon-o" is-link to="/my/vouchers" />
      </van-cell-group>

      <van-cell-group v-if="isMerchant" inset class="menu-group">
        <van-cell title="商家中心" icon="manager-o" is-link to="/merchant/home" />
        <van-cell title="核销代金券" icon="scan" is-link to="/merchant/redeem" />
      </van-cell-group>

      <van-cell-group v-if="userInfo?.openid !== undefined" inset class="menu-group">
        <van-cell title="微信账号" icon="wechat">
          <template #right-icon>
            <span v-if="userInfo?.openid" class="bind-status">已绑定</span>
            <span v-else>未绑定</span>
          </template>
        </van-cell>
      </van-cell-group>
    </div>

    <div class="logout-btn">
      <van-button round block type="danger" plain @click="logout">退出登录</van-button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted, inject } from 'vue'
import DesktopProfile from '@/desktop/DesktopProfile.vue'
import { useRouter } from 'vue-router'
import { showConfirmDialog } from 'vant'
import { useAuthStore } from '@/stores/auth'
import { getProfile } from '@/api/user'
import { getPostBadges } from '@/api/post'
import { getOrderBadges } from '@/api/order'

const desktop = inject('desktop')
const router = useRouter()
const authStore = useAuthStore()
const userInfo = computed(() => authStore.userInfo)
const availablePoints = computed(() => authStore.availablePoints)
const isMerchant = computed(() => authStore.userInfo?.role === 'merchant')

// 发帖新提交 / 接单已出结果未读数
const unreadSubmissions = ref(0)
const orderResultCount = ref(0)

// 头像显示
const avatarDisplay = ref('/look.svg')

watch(() => authStore.userInfo, (val) => {
  avatarDisplay.value = val?.avatarUrl || '/look.svg'
}, { immediate: true })

const onAvatarError = () => {
  avatarDisplay.value = '/look.svg'
}

const loadBadges = async () => {
  try {
    const [postRes, orderRes] = await Promise.all([
      getPostBadges(),
      getOrderBadges(),
    ])
    unreadSubmissions.value = Number(postRes?.unreadSubmissions) || 0
    orderResultCount.value = Number(orderRes?.resultCount ?? orderRes?.newSelectedCount ?? 0) || 0
  } catch {
    // 静默失败
  }
}

const refreshProfile = async () => {
  try {
    const res = await getProfile()
    authStore.updateUserInfo(res)
  } catch (error) {
    // 静默失败
  }
}

onMounted(() => {
  refreshProfile()
  loadBadges()
})



const logout = () => {
  showConfirmDialog({
    title: '确认退出',
    message: '确定要退出登录吗？',
    confirmButtonText: '确定退出',
    cancelButtonText: '取消',
  }).then(() => {
    authStore.clearAuth()
    router.replace('/login')
  }).catch(() => {})
}
</script>

<style scoped>
.pc-menus { display:contents }
.profile-page { min-height: 100vh; background: #f5f5f5; padding-bottom: 24px; }
.profile-header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 24px; text-align: center; color: white; }
.user-name { font-size: 20px; font-weight: 600; margin-top: 12px; }
.user-id { font-size: 12px; opacity: 0.8; margin-top: 4px; }
.stats-group { margin: -30px 16px 12px; border-radius: 12px; overflow: hidden; }
.stat-value { font-size: 20px; font-weight: 600; color: #333; }
.stat-label { font-size: 12px; color: #999; margin-top: 4px; }
.menu-group { margin: 12px 16px; border-radius: 12px; overflow: hidden; }
.bind-status { font-size: 12px; color: #07c160; }
.logout-btn { padding: 24px 16px; }
</style>
