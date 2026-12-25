<template>
  <aside class="pc-rail">
    <router-link class="pc-logo" to="/"><img src="/look.svg" width="37" alt=""/>帮我看看</router-link>
    <router-link class="pc-create" to="/post/create"><MarkIcon name="plus" :size="20"/>发布需求</router-link>
    <nav aria-label="站点导航">
      <section v-for="group in groups" :key="group.title">
        <h2>{{ group.title }}</h2>
        <router-link v-for="[url,icon,name] of group.items" :key="url" :to="url" :class="{current: active === url}">
          <MarkIcon :name="icon" :size="20"/>{{ name }}<em v-if="navBadge(url) > 0" class="pc-badge">{{ navBadge(url) > 99 ? '99+' : navBadge(url) }}</em>
        </router-link>
      </section>
    </nav>
    <button type="button" class="pc-guide" @click="show=true"><MarkIcon name="guide" :size="19"/>使用指南</button>
  </aside>
  <header class="pc-top">
    <div class="pc-caption">
      <button v-if="parent" class="pc-back" aria-label="返回上一级" @click="back"><MarkIcon name="back" :size="20"/></button>
      <h1>{{ headings[route.name] || route.meta.title || '帮我看看' }}</h1>
    </div>
    <div id="pc-search-slot"></div>
    <div class="pc-identity">
      <template v-if="auth.isLoggedIn">
        <router-link class="pc-balance" to="/points"><MarkIcon name="coin" :size="18"/>{{ user ? auth.availablePoints : '—' }} 积分</router-link>
        <router-link class="pc-user" to="/profile">
          <span><img :src="user?.avatarUrl || '/look.svg'" width="34" height="34" alt="" @error="fallback"/><i v-if="hasNews" aria-label="有新动态"/></span>
          <b>{{ user?.nickname || '个人中心' }}</b><MarkIcon name="right" :size="15"/>
        </router-link>
      </template>
      <router-link v-else class="pc-user" :to="{path:'/login',query:{redirect:route.fullPath}}"><MarkIcon name="me" :size="20"/>登录 / 注册</router-link>
    </div>
  </header>
  <HowItWorks v-model="show"/>
</template>
<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import MarkIcon from '@/components/MarkIcon.vue'
import HowItWorks from '@/components/HowItWorks.vue'
const props = defineProps({ hasNews:Boolean, orderBadge:{type:Number,default:0}, postBadge:{type:Number,default:0} })
function navBadge(url) {
  if (url === '/my/orders') return props.orderBadge
  if (url === '/my/posts') return props.postBadge
  return 0
}
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const user = computed(() => auth.userInfo)
const show = ref(false)
const headings = {Home:'互助广场', PostDetail:'需求详情', PostCreate:'发布需求', MyPosts:'我的发布', RotationDetail:'推广详情', Profile:'个人中心', MyExchanges:'兑换记录'}
const groups = computed(() => [
  {title:'发现',items:[['/','plaza','互助广场'],['/shop','bag','积分商城'],['/my/exchanges','coin','兑换记录']]},
  {title:'我的',items:[['/my/posts','edit','我的发布'],['/my/orders','tasks','我的接单'],['/my/vouchers','ticket','我的代金券'],['/profile','me','个人中心']]},
  ...(user.value?.role === 'merchant' ? [{title:'商家',items:[['/merchant/home','store','商家中心'],['/merchant/redeem','camera','扫码核销']]}] : [])
])
const parent = computed(() => ({PostDetail:route.query.from === 'my-orders' ? '/my/orders' : '/', ShopDetail:'/shop', PostCreate:'/', OrderSubmit:'/my/orders', ProfileEdit:'/profile', Points:'/profile', Credit:'/profile', RotationDetail:'/', MyExchanges:'/shop'})[route.name])
const active = computed(() => route.name === 'MyExchanges' ? route.path : parent.value || route.path)
function back() {
  if (window.history.state?.back && !window.history.state.back.startsWith('/login')) router.back()
  else router.replace(parent.value)
}
function fallback(e) { e.target.src = '/look.svg' }
</script>
