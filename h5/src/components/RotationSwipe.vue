<template>
  <section v-if="ads.length" class="rotation-swipe" aria-label="商家推广" aria-roledescription="轮播"
    @mouseenter="hover = true" @mouseleave="hover = false"
    @focusin="focused = true" @focusout="focused = false"
    @keydown.left.prevent="swipe?.prev()" @keydown.right.prevent="swipe?.next()">
    <van-swipe ref="swipe" :key="sequence" :autoplay="autoplay" :duration="reduced ? 0 : 380"
      :touchable="multiple" :show-indicators="false" @change="current = $event">
      <van-swipe-item v-for="(ad, i) in ads" :key="ad.id">
        <button type="button" class="picture" :tabindex="i === current ? 0 : -1" :aria-label="ad.title || '查看推广'" @click="open(ad)">
          <img :src="ad.imageUrl" alt="" draggable="false" @error="discard(ad)" />
        </button>
      </van-swipe-item>
    </van-swipe>
    <div class="caption">
      <button type="button" class="story" @click="open(active)">
        <span class="badge">推广</span><span class="title">{{ active.title || '商家推荐' }}</span>
        <span v-if="desktop && active.description" class="promo-copy">{{ active.description }}</span>
        <span v-if="desktop" class="promo-link">查看详情 <MarkIcon name="arrow" :size="15"/></span>
        <MarkIcon v-else-if="!multiple" name="arrow" :size="16"/>
      </button>
      <div v-if="multiple" class="controls">
        <button v-for="(ad, i) in ads" :key="ad.id" type="button" :aria-label="`第 ${i+1} 张推广`"
          :aria-pressed="i === current" @click="swipe?.swipeTo(i)"><span /></button>
        <button type="button" class="toggle" :aria-label="paused ? '播放轮播' : '暂停轮播'" @click="paused = !paused">
          <svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor" aria-hidden="true"><path :d="paused ? 'M4 2L14 8L4 14Z' : 'M4 3h3v10H4zM9 3h3v10H9z'"/></svg>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, onActivated, onDeactivated, onUnmounted, inject } from 'vue'
import { useRouter } from 'vue-router'
import { getActiveRotations } from '@/api/rotation'
import MarkIcon from './MarkIcon.vue'

const desktop = inject('desktop', false)
const emit = defineEmits(['available'])
const router = useRouter()
const ads = ref([])
const current = ref(0)
const swipe = ref(null)
const hover = ref(false)
const focused = ref(false)
const visible = ref(true)
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const paused = ref(reduced)
const active = computed(() => ads.value[current.value] || ads.value[0])
const multiple = computed(() => ads.value.length > 1)
const sequence = computed(() => ads.value.map(a => a.id).join('|'))
const autoplay = computed(() => multiple.value && visible.value && !hover.value && !focused.value && !paused.value ? 5000 : 0)
let version = 0
let expiryTimer

function isLive(ad) {
  const end = ad.endTime || ad.expiresAt
  return !end || Date.parse(end) > Date.now()
}
function display(list) {
  clearTimeout(expiryTimer)
  const previous = sequence.value
  ads.value = list.filter(isLive)
  if (previous !== sequence.value) current.value = 0
  emit('available', !!ads.value.length)
  const ends = ads.value.map(a => Date.parse(a.endTime || a.expiresAt)).filter(Number.isFinite)
  if (ends.length) {
    const delay = Math.min(2147483647, Math.max(1, Math.min(...ends) - Date.now() + 50))
    expiryTimer = setTimeout(() => display(ads.value), delay)
  }
}
function discard(ad) {
  display(ads.value.filter(a => a.id !== ad.id))
}
// 保留街景，等首图可用再切换。失效图片不占位，也不影响需求列表。
async function reload() {
  const id = ++version
  try {
    const res = await getActiveRotations()
    const rows = res?.data ?? res
    const list = (Array.isArray(rows) ? rows : rows?.list || []).filter(a => a?.id && a.imageUrl && isLive(a))
    while (list.length && id === version) {
      const image = new Image()
      image.src = list[0].imageUrl
      try { await image.decode(); break } catch { list.shift() }
    }
    if (id === version) display(list)
  } catch {
    if (id === version) display([])
  }
}
function open(ad) {
  if (!ad || !isLive(ad)) return
  if (ad.linkPostId) return router.push('/post/' + encodeURIComponent(ad.linkPostId))
  if (ad.linkUrl && /^https?:\/\//i.test(ad.linkUrl)) {
    window.open(ad.linkUrl, '_blank', 'noopener,noreferrer')
    return
  }
  const { id, title, description, imageUrl } = ad
  router.push({ path: '/rotation-detail', query: { id, title, description, imageUrl } })
}
function leave() {
  visible.value = hover.value = focused.value = false
  version++
  clearTimeout(expiryTimer)
}
onActivated(() => { visible.value = true; display(ads.value) })
onDeactivated(leave)
onUnmounted(leave)
defineExpose({ reload })
</script>

<style scoped>
.rotation-swipe { --rail:44px; height:100%; min-width:0; overflow:hidden; border-radius:22px; isolation:isolate; background:white; box-shadow:0 5px 18px #13382f0e }
.rotation-swipe :deep(.van-swipe) { height:calc(100% - var(--rail)); background:#e4ede6 }
.picture,.picture img { display:block; width:100%; height:100% }
.picture img { object-fit:cover; object-position:center 55% }
.caption,.story,.controls,.controls button { display:flex; align-items:center }
.caption { height:var(--rail); padding:0 13px; gap:8px }
.story { gap:9px; text-align:left; height:100%; min-width:0; flex:1; font-size:14px; font-weight:650 }
.story svg { margin-left:auto; flex:none; color:var(--pine) }
.title { white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.badge { flex:none; padding:3px 6px; font-size:11px; font-weight:500; border-radius:6px; color:var(--pine); background:#e7f3ed }
.controls { flex:none }
.controls button { justify-content:center; width:19px; height:36px; color:var(--pine) }
.controls span { background:#c4d3cd; width:6px; height:6px; border-radius:8px; transition:width .18s }
.controls [aria-pressed=true] span { background:var(--pine); width:15px }
.controls .toggle { width:26px; margin-left:3px }
@media(max-width:760px){.rotation-swipe{ --rail:40px; border-radius:19px; height:calc(clamp(144px,45vw,236px) + var(--rail)) }.story{font-size:13px}.caption{padding:0 12px}}
</style>
