<template>
  <div class="shell" :class="{ 'has-dock': showDock && !desktop, 'at-home': route.name === 'Home', 'pc': desktop, 'pc-login': desktop && route.name === 'Login' }">
    <DesktopNav v-if="desktop && route.name !== 'Login'" :has-news="hasNews" :order-badge="orderBadge" :post-badge="postBadge" />
    <router-view v-slot="{ Component }">
      <keep-alive include="Home">
        <component :is="Component" />
      </keep-alive>
    </router-view>
    <TabBar v-if="showDock && !desktop" :order-badge="orderBadge" :profile-badge="postBadge" :section="dockSection" />
  </div>
</template>
<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount, provide } from 'vue'
import DesktopNav from './desktop/DesktopNav.vue'

import { useRoute } from 'vue-router'
import TabBar from './components/TabBar.vue'
import { useAuthStore } from './stores/auth'
import { getOrderBadges } from './api/order'
import { getPostBadges } from './api/post'

const query = window.matchMedia('(min-width: 960px)')
const desktop = ref(query.matches)
const resize = () => { desktop.value = query.matches }
query.addEventListener('change', resize)
onBeforeUnmount(() => query.removeEventListener('change', resize))
provide('desktop', desktop)
const route = useRoute()
const auth = useAuthStore()
// Secondary pages keep the cart/bar context of their parent section, just like the mini program.
const dockSections = {
  Home: 'home',
  MyOrders: 'orders',
  Shop: 'shop',
  Profile: 'profile',
  ProfileEdit: 'profile',
  MyPosts: 'profile',
  MyExchanges: 'profile',
  MyVouchers: 'profile',
  Points: 'profile',
  Credit: 'profile',
  MerchantHome: 'profile',
  MerchantRedeem: 'profile',
}
const dockSection = computed(() => dockSections[route.name] || '')
const showDock = computed(() => !!dockSection.value)
const postBadge = ref(0)
const orderBadge = ref(0)
const hasNews = computed(() => postBadge.value > 0 || orderBadge.value > 0)
let stamp = 0
watch([() => route.fullPath, () => route.name, () => auth.isLoggedIn], async () => {
  const batch = ++stamp
  if (!auth.isLoggedIn) { postBadge.value = 0; orderBadge.value = 0; return }
  if (!showDock.value) return
  try {
    const [posts, orders] = await Promise.all([getPostBadges(), getOrderBadges()])
    if (batch !== stamp) return
    postBadge.value = Number(posts?.unreadSubmissions) || 0
    const orderTotal = (Number(orders?.activeCount) || 0) + (Number(orders?.newSelectedCount) || 0)
    orderBadge.value = orderTotal || (orders?.hasRedDot ? 1 : 0)
  } catch { /* 状态提示不阻塞浏览 */ }
}, { immediate: true })
onMounted(() => auth.init())
</script>
