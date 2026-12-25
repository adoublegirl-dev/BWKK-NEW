<template>
  <nav class="dock" aria-label="主导航">
    <router-link v-for="item in links" :key="item.path" :to="item.path" :class="{ publish: item.icon === 'plus', current: section === item.section }" @click="backTop(item)">
      <span><MarkIcon :name="item.icon" :size="item.icon === 'plus' ? 26 : 23"/><i v-if="item.path === '/profile' && orderRedDot" aria-label="有新动态" /></span>
      {{ item.text }}
    </router-link>
  </nav>
</template>
<script setup>
import { useRoute } from 'vue-router'
import MarkIcon from './MarkIcon.vue'
defineProps({ orderRedDot: Boolean, section: { type: String, default: '' } })
const route = useRoute()
const links = [
  { path: '/', text: '广场', icon: 'plaza', section: 'home' },
  { path: '/my/orders', text: '接单', icon: 'tasks', section: 'orders' },
  { path: '/post/create', text: '发布', icon: 'plus', section: 'publish' },
  { path: '/shop', text: '商城', icon: 'bag', section: 'shop' },
  { path: '/profile', text: '我的', icon: 'me', section: 'profile' },
]
function backTop(item) {
  if (route.path === item.path) window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>
<style scoped>
.dock{position:fixed;z-index:20;bottom:0;left:50%;transform:translateX(-50%);width:min(100%,630px);display:flex;align-items:center;background:#fffffff5;backdrop-filter:blur(16px);border-top:1px solid var(--edge);padding:6px 5px calc(5px + env(safe-area-inset-bottom));box-shadow:0 -8px 32px #16392e09}
a{flex:1;display:grid;justify-items:center;gap:3px;color:var(--dim);font-size:11px;line-height:16px}
span{position:relative;display:grid;place-items:center;height:26px;transition:transform .2s}
a:active span{transform:scale(.9)}
i{position:absolute;top:0;right:-4px;width:9px;height:9px;border:1px solid white;background:#ef643c;border-radius:10px}
.current,.publish{font-weight:700;color:var(--pine)}
.publish span{margin-top:-17px;height:43px;width:51px;border-radius:18px;color:white;background:var(--pine);box-shadow:0 4px 14px #00695730}
@media(min-width:660px){.dock{bottom:14px;border-radius:26px;border:1px solid var(--edge);box-shadow:0 10px 45px #17393220}a{display:flex;gap:8px;align-items:center;justify-content:center;height:44px;font-size:14px}.publish{border-radius:18px;background:var(--pine);color:white}.publish span{margin:0;width:auto;box-shadow:none}}
@media(min-width:980px){
  .at-home .dock { top:17px; bottom:auto; left:calc(50% - 210px); width:545px; transform:none; padding:0; height:48px; border:none; background:none; box-shadow:none; backdrop-filter:none }
  .at-home a:not(.publish):hover { color:var(--pine) }
  .at-home .publish{border-radius:15px;height:40px}
}
</style>
