<template>
  <button type="button" class="request-card" @click="$emit('click', post)">
    <span class="identity">
      <img v-if="person.avatarUrl && !broken" :src="person.avatarUrl" alt="" loading="lazy" @error="broken=true"/>
      <span v-else class="initial">{{ Array.from(person.nickname || '邻')[0] }}</span>
      <span class="author">{{ person.nickname || (mine ? '我发布的' : '附近用户') }}</span>
      <span v-if="post.postType === 'merchant'" class="business"><MarkIcon name="store" :size="13"/>商家</span>
      <span v-if="mine && person.nickname">我</span>
      <span class="age">{{ time }}</span>
    </span>
    <span class="bounty"><MarkIcon :name="post.rewardType === 'voucher' ? 'bag' : 'coin'" :size="16"/>
      <template v-if="post.rewardType === 'voucher'">代金券</template>
      <template v-else><strong>{{ post.rewardAmount || 0 }}</strong>积分</template>
    </span>
    <span class="title"><em v-if="urgent || (post.isUrgent && post.urgentStatus === 'active')">加急</em>{{ title }}</span>
    <span v-if="post.description && title !== post.description" class="summary">{{ post.description }}</span>
    <span class="meta">
      <span class="place"><MarkIcon name="pin" :size="15"/><span>{{ post.locationName || post.address || '地点见详情' }}</span><b v-if="distance">{{ distance }}</b></span>
      <span class="views"><MarkIcon name="eye" :size="16"/>{{ post.viewCount || 0 }}</span>
      <span class="state" :class="{ active: post.status === 'active' }">{{ state }}</span>
    </span>
  </button>
</template>
<script setup>
import { ref, computed } from 'vue'
import MarkIcon from './MarkIcon.vue'
const props = defineProps({ post:{type:Object,required:true}, userLocation:Object, currentUserId:String, urgent:Boolean })
defineEmits(['click'])
const broken = ref(false)
const person = computed(() => props.post.user || {})
const mine = computed(() => props.currentUserId && (person.value.id || props.post.userId) === props.currentUserId)
const title = computed(() => props.post.title || props.post.description || '帮我看看')
const state = computed(() => {
  const {status,orderCount} = props.post
  if (status === 'active') return orderCount ? orderCount + ' 人接单' : '待接单'
  return ({completed:'已完成',expired:'已截止',cancelled:'已取消'})[status] || '查看详情'
})
const time = computed(() => {
  const date = new Date(props.post.createdAt)
  const mins = Math.floor((Date.now() - date) / 60000)
  if (!Number.isFinite(mins)) return ''
  if (mins < 1) return '刚刚'
  if (mins < 60) return mins + ' 分钟前'
  if (mins < 1440) return Math.floor(mins/60) + ' 小时前'
  return (date.getMonth()+1) + '月' + date.getDate() + '日'
})
const distance = computed(() => {
  const a = props.userLocation, b = props.post
  if (!a || ![a.latitude,a.longitude,b.latitude,b.longitude].every(Number.isFinite)) return ''
  const rad = Math.PI/180
  const h = Math.sin((a.latitude-b.latitude)*rad/2)**2 + Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((a.longitude-b.longitude)*rad/2)**2
  const meters = 12742000*Math.asin(Math.sqrt(Math.min(h,1)))
  return meters < 1000 ? Math.round(meters)+' m' : (meters/1000).toFixed(1)+' km'
})
</script>
<style scoped>
.request-card{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;text-align:left;width:100%;padding:22px 24px 16px;border:1px solid var(--edge);border-radius:21px;background:white;box-shadow:0 4px 10px #13382f03;transition:border-color .2s,box-shadow .2s,transform .18s}
@media(hover:hover){.request-card:hover{border-color:#afcfc2;box-shadow:0 6px 20px #12382c09;transform:translateY(-1px)}}
.request-card:active{transform:scale(.99)}
.identity,.bounty,.meta,.meta>span,.business{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--dim)}
.identity{min-width:0;white-space:nowrap;margin-right:8px;overflow:hidden}
.identity img,.initial{width:29px;height:29px;flex:none;border-radius:50%;object-fit:cover;background:#e2f1ea;display:grid;place-items:center;color:var(--pine);font-weight:700}
.author{font-size:13px;overflow:hidden;text-overflow:ellipsis;color:#35544b;font-weight:600}.age{font-size:12px}.business{gap:3px;color:var(--pine)}
.bounty{background:#fff1d9;color:#a3540d;padding:5px 10px;border-radius:12px;gap:4px;font-weight:600;line-height:1.3}
.bounty strong{font-size:17px;font-variant-numeric:tabular-nums}
.title,.summary,.meta{grid-column:1/-1;overflow-wrap:anywhere}
.title{font-size:19px;font-weight:700;line-height:1.5;letter-spacing:-.02em;margin-top:14px}
em{display:inline-block;vertical-align:2px;background:#ffede5;color:#bc4821;padding:2px 7px;margin-right:8px;border-radius:7px;font-size:12px;font-style:normal}
.summary{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:15px;color:#51655f;line-height:1.7;margin-top:5px}
.meta{border-top:1px solid #eef1ed;margin-top:17px;padding-top:13px;gap:15px;line-height:20px}
.meta>span{gap:4px;white-space:nowrap}.place{flex:1;min-width:0}.place span{overflow:hidden;text-overflow:ellipsis}.place svg,.place b{flex:none;color:var(--pine)}.place b{margin-left:3px;font-weight:500}
.state.active{color:var(--pine);font-weight:600}.state.active:before{content:'';width:6px;height:6px;background:#26a478;border-radius:50%;margin-right:3px}
@media(max-width:600px){.request-card{padding:16px 16px 13px;border-radius:18px}.title{font-size:17px;margin-top:12px}.summary{font-size:14px}.bounty{padding:5px 8px}.bounty strong{font-size:16px}.meta{gap:11px;margin-top:13px;padding-top:11px}.identity{gap:6px}}
@media(max-width:360px){.age,.meta .views{display:none}}
</style>
