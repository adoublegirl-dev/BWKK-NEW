<template>
  <main class="square">
    <header v-if="!desktop" class="mast">
      <h1><img src="/look.svg" alt="" width="36" height="36"/>帮我看看</h1>
      <button class="where" @click="locate(false)" :disabled="locating" aria-label="刷新我的位置">
        <MarkIcon name="pin" :size="17"/><span>{{ locating ? '定位中…' : position?.name || '开启定位' }}</span>
      </button>
      <button class="help" @click="guide = true" aria-label="使用指南"><MarkIcon name="guide"/><span>使用指南</span></button>
    </header>

    <section class="panorama" :class="{ promoted: hasRotation }" aria-label="搜索需求">
      <RotationSwipe ref="rotation" @available="hasRotation = $event" />
      <div class="intro">
        <h2>出发前，先问问<span>。</span></h2>
        <p>让路过的人，捎来答案。</p>
      </div>
      <Teleport :key="desktop && route.name === 'Home' ? 'header' : 'inline'" to="#pc-search-slot" :disabled="!desktop || route.name !== 'Home'">
      <form role="search" @submit.prevent="search(draft)">
        <MarkIcon name="search" :size="20"/>
        <input ref="searchField" v-model="draft" type="search" aria-label="搜索需求" placeholder="搜地点、标题或需求" maxlength="80" enterkeyhint="search" @input="!$event.target.value && keyword && search('')" />
        <button type="button" v-if="draft" class="wipe" aria-label="清空搜索" @click="search('')"><MarkIcon name="close" :size="15"/></button>
        <kbd v-if="desktop && !draft" aria-hidden="true">/</kbd>
        <button type="submit" class="bw-primary">搜索</button>
      </form>
      </Teleport>
    </section>

    <div v-if="hint" class="welcome">
      <button @click="guide=true"><MarkIcon name="compass" :size="19"/>第一次来？看看怎么发帖和接单 <MarkIcon name="arrow" :size="16"/></button>
      <button @click="dismiss" aria-label="关闭新手提示"><MarkIcon name="close" :size="16"/></button>
    </div>
    <div class="columns">
      <div class="feed">
        <div class="filters">
          <div class="channels" aria-label="需求类型">
            <button v-for="t in channels" :key="t.id" :aria-pressed="channel===t.id" @click="switchChannel(t.id)">{{ t.text }}</button>
          </div>
          <button v-if="desktop" class="pc-location" @click="locate(false)" :disabled="locating" title="刷新定位"><MarkIcon name="pin" :size="16"/>{{ locating ? '定位中…' : position?.name || '开启定位' }}</button>
          <div class="sorts" aria-label="排序方式">
            <button v-for="s in sorts" :key="s.id" :aria-pressed="sort===s.id" @click="sortBy(s.id)">{{ s.text }}</button>
          </div>
          <button v-if="desktop" type="button" class="pc-refresh" title="刷新广场" aria-label="刷新广场" :disabled="loading" @click="refresh"><MarkIcon name="refresh" :size="17"/></button>
        </div>
        <button v-if="keyword" class="query" @click="search('')">搜索「{{ keyword }}」<MarkIcon name="close" :size="15"/></button>
        <van-pull-refresh v-model="refreshing" @refresh="refresh">
          <van-list v-model:loading="loading" :finished="finished" :error="failed" error-text="" :immediate-check="false" :offset="180" @load="loadMore" :finished-text="posts.length ? '已经到底了' : ''">
            <div class="stream" :aria-busy="loading">
              <PostCard v-for="post in posts" :key="post.id" :post="post" :urgent="urgentIds.has(post.id)" :user-location="position" :current-user-id="auth.userInfo?.id" @click="router.push('/post/'+post.id)" />
            </div>
            <template #loading>
              <template v-if="!posts.length"><div class="shimmer" v-for="n in 2" :key="n"><i/><i/><i/></div></template>
              <van-loading v-else size="18px">正在加载</van-loading>
            </template>
          </van-list>
          <div v-if="failed" class="blank" role="alert">
            <MarkIcon name="compass" :size="38"/><h3>这次没能加载需求</h3>
            <button class="bw-line" @click="loadMore()">重新加载</button>
          </div>
          <div v-else-if="!loading && !posts.length && finished" class="blank">
            <img src="/waiting.svg" alt="" width="138" height="89"/>
            <h3>{{ keyword ? '没有找到相关需求' : channel==='merchant' ? '暂时没有商家任务' : '这里还没有新需求' }}</h3>
            <p>{{ keyword ? '换个更短的词，或试试地点名称。' : channel==='merchant' ? '去广场看看大家在问什么。' : '从一句「那家店今天开着吗？」开始。' }}</p>
            <button v-if="keyword" class="bw-line" @click="search('')">清空搜索</button>
            <button v-else-if="channel==='merchant'" class="bw-line" @click="switchChannel('all')">全部需求</button>
            <router-link v-else to="/post/create" class="bw-line">发布需求<MarkIcon name="arrow" :size="16"/></router-link>
          </div>
        </van-pull-refresh>
      </div>
      <DesktopContext v-if="desktop" :posts="posts" @guide="guide=true" />
      <aside v-else>
        <section class="start">
          <div class="encourage"><MarkIcon name="pin"/><h3>想请人帮忙看看？</h3></div>
          <p>选好地点，留下一个具体问题。有人回复后，你来选出最有用的答案。</p>
          <router-link class="bw-primary" to="/post/create"><MarkIcon name="plus" :size="18"/>发布需求</router-link>
        </section>
        <section class="mini-guide">
          <h3>顺路帮个忙</h3>
          <div v-for="s in tips" :key="s.name"><MarkIcon :name="s.name" :size="20"/><span>{{ s.copy }}</span></div>
          <button @click="guide = true">查看使用指南 <MarkIcon name="arrow" :size="16"/></button>
        </section>
      </aside>
    </div>

    <HowItWorks v-model="guide"/>
  </main>
</template>

<script setup>
import { computed, onActivated, onDeactivated, onUnmounted, ref, watch, inject } from 'vue'
import DesktopContext from '@/desktop/DesktopContext.vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast } from 'vant'
import PostCard from '@/components/PostCard.vue'
import RotationSwipe from '@/components/RotationSwipe.vue'
import MarkIcon from '@/components/MarkIcon.vue'
import HowItWorks from '@/components/HowItWorks.vue'
import { getPosts } from '@/api/post'
import { loadMap } from '@/utils/map'
import { useFeed } from '@/utils/useFeed'
import { getActiveUrgentPosts } from '@/api/urgent'
import { useAuthStore } from '@/stores/auth'

defineOptions({ name: 'Home' })
const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const desktop = inject('desktop')
const searchField = ref(null)
function shortcuts(e) {
  if (!desktop.value || guide.value || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
  if (e.key === 'Escape' && e.target === searchField.value) { e.preventDefault(); search(''); return }
  if (e.key !== '/' || e.target.closest('input,textarea,[contenteditable]')) return
  e.preventDefault()
  searchField.value?.focus({ preventScroll:true })
  searchField.value?.select()
  window.scrollTo({ top:0, behavior:'instant' })
}
const guide = ref(false)
const rotation = ref(null)
const hasRotation = ref(false)
const hint = ref(!localStorage.getItem('bwkk.guide.v2'))
function dismiss() {
  hint.value = false
  localStorage.setItem('bwkk.guide.v2','1')
}
watch(guide, open => { if (open) dismiss() })
const tips = [
  {name:'compass',copy:'查找顺路的需求，确认截止时间'},
  {name:'camera',copy:'到达现场，拍照回复'},
  {name:'coin',copy:'回复被选中后，领取奖励'}
]
const channels = [{id:'all',text:'全部需求'}, {id:'merchant',text:'商家任务'}]
const sorts = [{id:'latest',text:'最新'}, {id:'reward',text:'高赏'}, {id:'nearest',text:'距离'}]
const channel = ref('all')
const sort = ref('latest')
const draft = ref('')
const keyword = ref('')
const position = ref(null)
const locating = ref(false)
const activeUrgent = ref([])
const urgentIds = computed(() => new Set(activeUrgent.value.map(p => p.id)))
const { rows:posts, loading, refreshing, finished, failed, onLoad:loadMore, onRefresh, reset:reload } = useFeed(params => getPosts({
  ...params,
  sort: sort.value,
  keyword: keyword.value || undefined,
  postType: channel.value === 'merchant' ? 'merchant' : undefined,
  latitude: position.value?.latitude,
  longitude: position.value?.longitude,
}), 12, false)
let seen = false
let visible = false
let locationIntent = 0
let urgentVersion = 0

function refresh() {
  rotation.value?.reload()
  const version = ++urgentVersion
  getActiveUrgentPosts().then(rows => {
    if (version === urgentVersion) activeUrgent.value = Array.isArray(rows) ? rows : []
  }).catch(() => {})
  onRefresh()
}
function search(input) {
  draft.value = keyword.value = input.trim()
  document.activeElement?.blur()
  reload()
}
function switchChannel(key) {
  if (key === channel.value) return
  channel.value = key
  sort.value = key === 'merchant' && position.value ? 'nearest' : 'latest'
  locationIntent++
  reload()
}
function sortBy(key) {
  locationIntent++
  if (key === 'nearest' && !position.value) return locate(true)
  if (sort.value === key) return
  sort.value = key
  reload()
}
function locate(byDistance) {
  if (locating.value) return
  if (!navigator.geolocation) return showToast('此浏览器不支持定位，仍可按地点搜索')
  const intent = ++locationIntent
  locating.value = true
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    locating.value = false
    if (!visible) return
    const { latitude, longitude } = coords
    position.value = { latitude, longitude, name:'当前位置' }
    if (byDistance && intent === locationIntent) sort.value = 'nearest'
    if (sort.value === 'nearest') reload()
    const point = position.value
    const map = await loadMap()
    if (!map || point !== position.value || !visible) return
    map.plugin(['AMap.Geocoder'], () => {
      new window.AMap.Geocoder().getAddress([longitude, latitude], (status, data) => {
        const city = data?.regeocode?.addressComponent
        if (point === position.value && status === 'complete') point.name = city?.district || city?.township || '当前位置'
      })
    })
  }, () => {
    locating.value = false
    if (visible) showToast('未能定位，仍可按地点搜索')
  }, { timeout: 9000, maximumAge: 60000 })
}
function resetHome(){
  keyword.value = draft.value = ''
  channel.value = 'all'
  sort.value = 'latest'
  posts.value = []
  refresh()
}
onActivated(() => {
  visible = true
  window.addEventListener('home-refresh',resetHome)
  window.addEventListener('keydown',shortcuts)
  if (route.query.refresh === '1') {
    router.replace('/')
    resetHome()
  } else if (!seen) refresh()
  else rotation.value?.reload()
  seen = true
})
function leave(){
  visible = false
  guide.value = false
  window.removeEventListener('home-refresh',resetHome)
  window.removeEventListener('keydown',shortcuts)
}
onDeactivated(leave)
onUnmounted(leave)
</script>
<style scoped src="./square.css"></style>
