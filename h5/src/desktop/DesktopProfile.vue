<template>
  <main class="desk-account">
    <section class="identity-panel panel">
      <router-link class="photo" to="/profile/edit" aria-label="更换头像"><img :src="avatar" alt="" @error="$emit('avatar-error')"/></router-link>
      <div class="name">
        <h2>{{ user?.nickname || '个人资料' }}</h2>
        <div><span v-if="user?.role==='merchant'" class="merchant">商家</span><span v-if="user?.city">{{ user.city }}</span><span v-if="user?.id">ID {{ user.id.slice(-8) }}</span></div>
      </div>
      <router-link class="edit" to="/profile/edit"><MarkIcon name="edit" :size="15"/>编辑资料</router-link>
      <div class="reputation">
        <router-link v-for="[key,label] in scores" :key="key" :to="'/credit?type='+key"><b>{{ user?.[key+'Credit'] ?? '—' }}</b>{{ label }}</router-link>
      </div>
    </section>
    <div class="activity">
    <section class="inbox panel">
      <header><h2>我的任务</h2><router-link :to="own ? '/my/posts' : '/my/orders'">查看全部 <MarkIcon name="right" :size="14"/></router-link></header>
      <div class="tabs">
        <button :aria-pressed="own" @click="own=true">我发布的 <em v-if="unread">{{ unread }} 未读</em></button>
        <button :aria-pressed="!own" @click="own=false">我接的 <i v-if="pending"/></button>
      </div>
      <p v-if="loading" class="state">读取任务中…</p>
      <p v-else-if="!rows" class="state">暂时无法读取任务。<button @click="load">重试</button></p>
      <div v-else-if="rows.length===0" class="state"><img src="/waiting.svg" width="116" alt=""/>
        <p>{{ own ? '还没有发布过需求' : '还没有接过任务' }}</p><router-link :to="own ? '/post/create' : '/'">{{ own ? '发布第一条需求' : '去广场看看' }}</router-link>
      </div>
      <router-link v-for="r in rows || []" :key="r.key" :to="r.url" class="task">
        <div class="task-copy"><h3>{{ r.title }}</h3><p>{{ r.place }}<span v-if="r.date"> · {{ r.date }}</span></p></div>
        <div class="task-info"><strong>{{ r.reward }}</strong><span :class="{highlight:r.work}">{{ r.status }}</span></div>
        <MarkIcon name="right" :size="16"/>
      </router-link>
    </section>
    <section class="panel ledger">
      <header><h2>最近积分变动</h2><router-link to="/points">全部明细 <MarkIcon name="right" :size="14"/></router-link></header>
      <p v-if="ledgerError" class="state">暂时无法加载，<button @click="loadLedger">重新加载</button></p>
      <p v-else-if="ledger && !ledger.length" class="state">还没有积分变动</p>
      <div v-for="item in ledger" :key="item.id" class="entry">
        <span><MarkIcon name="coin" :size="18"/></span>
        <div>{{ item.description || '积分变化' }}<time>{{ new Date(item.createdAt).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}) }}</time></div>
        <b>{{ item.delta }}</b>
      </div>
    </section>
    </div>
    <aside class="account-tools">
      <section class="wallet panel">
        <header><span>可用积分</span><router-link to="/points">积分明细 <MarkIcon name="right" :size="14"/></router-link></header>
        <strong>{{ user ? points : '—' }}</strong>
        <p>冻结 {{ user?.frozenPoints ?? '—' }}　·　总计 {{ user?.totalPoints ?? '—' }}</p>
        <router-link class="redeem" to="/shop">去商城兑换 <MarkIcon name="arrow" :size="17"/></router-link>
      </section>
      <section class="actions panel">
        <router-link v-for="[path,icon,title] in tools" :key="path" :to="path"><MarkIcon :name="icon" :size="18"/>{{ title }}<MarkIcon name="right" :size="14"/></router-link>
      </section>
      <footer><span v-if="user?.openid !== undefined">微信{{ user.openid ? '已绑定' : '未绑定' }}</span><button @click="$emit('logout')">退出登录</button></footer>
    </aside>
  </main>
</template>
<script setup>
import { computed, onMounted, ref } from 'vue'
import { getPoints } from '@/api/payment'
import { getMyPosts } from '@/api/user'
import { getMyOrders } from '@/api/order'
import MarkIcon from '@/components/MarkIcon.vue'
const props=defineProps({user:Object,avatar:String,points:Number,unread:Number})
defineEmits(['logout','avatar-error'])
const scores=[['poster','发单信用'],['doer','接单信用']]
const tools=computed(()=>[
  ['/my/vouchers','ticket','我的代金券'],['/my/exchanges','bag','兑换记录'],
  ...(props.user?.role==='merchant' ? [['/merchant/home','store','商家中心'],['/merchant/redeem','camera','扫码核销']] : [])
])
const own=ref(true)
const loading=ref(true)
const posts=ref(null)
const orders=ref(null)
const pending=computed(()=>orders.value?.some(o=>o.status==='accepted'))
const labels={active:'进行中',completed:'已完成',expired:'已截止',cancelled:'已取消',accepted:'去提交',submitted:'待确认',selected:'已被采纳',rejected:'未被选中'}
const rows=computed(()=>{
  const source=own.value ? posts.value : orders.value
  if (!source) return null
  return source.map(r=>{
    const p=own.value ? r : r.post || {}
    const id=own.value ? r.id : r.postId || p.id
    const submit=!own.value && r.status==='accepted'
    return { key:r.id, title:p.title || p.description || '帮我看看', place:p.locationName || '地点见详情',
      date:r.createdAt ? new Date(r.createdAt).toLocaleDateString('zh-CN',{month:'short',day:'numeric'}) : '',
      status:own.value && r.unreadSubmissions ? `${r.unreadSubmissions} 条新动态` : labels[r.status] || '查看详情',
      work:submit || !!r.unreadSubmissions, reward:p.rewardType==='voucher' ? '代金券' : `${p.rewardAmount ?? 0} 积分`,
      url:submit ? `/order/submit/${id}?from=my-orders` : `/post/${id}` }
  })
})
async function load(){
  loading.value=true
  const params={page:1,pageSize:5}
  const read=async fn=>{ try { const res=await fn(params); return Array.isArray(res) ? res : res?.list || [] } catch { return null } }
  ;[posts.value,orders.value]=await Promise.all([read(getMyPosts),read(getMyOrders)])
  if(!posts.value?.length && orders.value?.length) own.value=false
  loading.value=false
}
const ledger=ref(null)
const ledgerError=ref(false)
async function loadLedger(){
  ledgerError.value=false
  try {
    const res=await getPoints({page:1,pageSize:3})
    ledger.value=(Array.isArray(res)?res:res?.list || []).slice(0,3).map(item=>{
      const sign=({freeze:'冻结 ',unfreeze:'解冻 ',spend:'−',refund:'+',earn:'+',compensate:'+',recharge:'+'})[item.type] || ''
      return {...item,delta:sign+item.amount}
    })
  } catch { ledgerError.value=true }
}
onMounted(load)
onMounted(loadLedger)
</script>
<style scoped>
.desk-account{display:grid;grid-template-columns:minmax(0,1fr) minmax(274px,30%);gap:22px;align-items:start}
.panel{background:white;border:1px solid var(--edge);border-radius:19px;padding:24px}
.identity-panel,.name div,.edit,.reputation,.reputation a,header,header a,.tabs,.tabs button,.task,.task-info,.redeem,.actions a,footer{display:flex;align-items:center}
.identity-panel{grid-column:1/-1;gap:18px;padding:26px 32px;background:linear-gradient(105deg,#e4f2e9,#fff 65%)}
.photo img{display:block;border-radius:24px;background:white;padding:3px;width:78px;height:78px;object-fit:cover}
.name,.task-copy{min-width:0}.name h2,.task h3{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.name h2{font-size:23px;margin-bottom:9px}
.name div{gap:12px;font-size:13px;color:var(--dim);flex-wrap:wrap}.merchant{padding:3px 7px;border-radius:6px;background:#c7e7d7;color:#105a4d}
.edit{border:1px solid #ccded5;border-radius:10px;padding:9px 13px;gap:6px;font-size:13px;flex:none;background:#ffffffbb;color:var(--pine)}
.reputation{margin-left:auto;gap:clamp(26px,4vw,70px);padding:0 3%;flex:none;border-left:1px solid var(--edge)}
.reputation a {flex-direction:column;gap:6px;font-size:13px;color:var(--dim)}.reputation b{font-size:23px;color:var(--ink)}
header{justify-content:space-between}header a,.redeem{gap:5px;font-size:13px;color:var(--pine)}h2{font-size:18px}
.tabs{gap:25px;border-bottom:1px solid var(--edge);margin-top:17px}.tabs button{padding:11px 0 14px;gap:6px;font-size:14px;color:var(--dim);border-bottom:2px solid transparent}
.tabs [aria-pressed=true]{color:var(--pine);font-weight:650;border-color:var(--pine)}em{font-style:normal;font-size:11px;padding:2px 6px;border-radius:6px;color:#a04c20;background:#fff0db}i{width:6px;height:6px;border-radius:50%;background:#dc7141}
.task{gap:14px;padding:22px 0;border-bottom:1px solid var(--edge)}.task:last-child{border:none;padding-bottom:4px}.task-copy{flex:1}.task h3{font-size:16px}.task p,.task-info{font-size:13px;color:var(--dim)}.task p{margin-top:8px}.task-info{flex-direction:column;gap:7px;align-items:flex-end}.task-info strong{color:var(--amber);font-size:15px}.highlight{color:var(--pine)}.task>svg,.actions a svg:last-child{color:#8b9b94}
.state{text-align:center;padding:36px 0;color:var(--dim);font-size:14px}.state p{margin:13px 0}.state a,.state button{color:var(--pine)}
.activity{display:grid;gap:18px;min-width:0}.entry{display:flex;align-items:center;gap:14px;padding:17px 0;border-bottom:1px solid var(--edge);font-size:14px;overflow-wrap:anywhere}.entry:last-child{border:none;padding-bottom:0}.entry span{display:grid;place-items:center;width:34px;height:34px;border-radius:12px;background:#fff2d9;color:var(--amber);flex:none}.entry b{margin-left:auto;color:var(--pine);white-space:nowrap}.entry time{display:block;margin-top:5px;color:var(--dim);font-size:12px}.account-tools{display:grid;gap:17px}.wallet{background:#125548;color:white;font-size:14px;border:0}.wallet strong{display:block;font-size:39px;line-height:1.3;margin:14px 0 2px}.wallet p{opacity:.8;font-size:13px}.wallet header a{color:#deefe4}.redeem{margin-top:22px;border-top:1px solid #ffffff30;padding-top:16px;color:white;justify-content:space-between;font-size:14px}
.actions{padding:5px 20px}.actions a{gap:11px;padding:16px 0;font-size:14px}.actions a+a{border-top:1px solid #eef1ed}.actions svg{color:var(--pine)}.actions a svg:last-child{margin-left:auto}
footer{font-size:13px;color:var(--dim);padding:0 8px}footer button{color:#a34232;margin-left:auto;padding:5px}.task:hover h3,.actions a:hover,.reputation a:hover{color:var(--pine)}.edit:hover{border-color:var(--pine)}
@media(max-width:1120px){.desk-account{gap:14px}.panel{padding:17px}.name h2{max-width:185px}.task{gap:9px}.task h3{font-size:14px}.actions{padding-block:0}}
</style>
