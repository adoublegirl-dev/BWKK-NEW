<template>
  <div class="shell" :class="{ 'has-dock': showDock, 'at-home': route.name === 'Home' }">
    <router-view v-slot="{ Component }">
      <keep-alive include="Home">
        <component :is="Component" />
      </keep-alive>
    </router-view>
    <TabBar v-if="showDock" :order-red-dot="hasNews" />
  </div>
</template>
<script setup>
import { computed, ref, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import TabBar from './components/TabBar.vue'
import { useAuthStore } from './stores/auth'
import { getOrderBadges } from './api/order'
import { getPostBadges } from './api/post'

const route = useRoute()
const auth = useAuthStore()
const showDock = computed(() => ['Home','Shop','Profile','MyOrders'].includes(route.name))
const hasNews = ref(false)
let stamp = 0
watch([() => route.path, () => auth.isLoggedIn], async () => {
  const batch = ++stamp
  if (!auth.isLoggedIn) { hasNews.value = false; return }
  if (!showDock.value) return
  try {
    const [posts, orders] = await Promise.all([getPostBadges(), getOrderBadges()])
    if (batch === stamp) hasNews.value = !!(posts?.unreadSubmissions || orders?.hasRedDot)
  } catch { /* 状态提示不阻塞浏览 */ }
}, { immediate: true })
onMounted(() => auth.init())
</script>
