<template>
  <section class="field-log" aria-label="现场回复">
    <header class="log-toolbar">
      <h2>现场回复 <small>{{ reports.length }}</small></h2>
      <div v-if="reports.length > 1" class="modes">
        <button type="button" :aria-pressed="!compare" @click="compare=false">逐条看</button>
        <button type="button" :aria-pressed="compare" @click="compare=true">并排对比</button>
      </div>
    </header>
    <p v-if="pending && !reports.length" class="quiet">正在取回现场回复…</p>
    <p v-else-if="failed" class="quiet">回复加载失败。<button @click="$emit('retry')">重新加载</button></p>
    <p v-else-if="!reports.length" class="quiet">{{ post.orderCount ? '有人接单了，等一份现场回复。' : '还没有人接单。' }}</p>
    <div v-else class="reports" :class="{compare:compare && reports.length>1}">
      <article v-for="r of reports" :key="r.id" class="report" :class="{chosen:r.status==='selected'}">
        <header>
          <img :src="r.user?.avatarUrl || '/look.svg'" alt="" width="34" height="34" @error="avatarFallback"/>
          <div class="who"><b>{{ r.user?.nickname || '接单人' }}</b><time :datetime="r.submittedAt">{{ r.time }}</time></div>
          <span v-if="r.status==='selected'" class="picked"><MarkIcon name="check" :size="15"/>已采纳</span>
          <small v-else-if="r.user?.doerCredit!=null">信用 {{ r.user.doerCredit }}</small>
        </header>
        <div class="report-body" :class="{ 'with-media':r.photos.length }">
          <div v-if="r.photos.length" class="photos">
            <button type="button" class="cover" aria-label="放大查看现场照片" @click="preview(r)">
              <img :src="r.photos[selection[r.id] || 0]" loading="lazy" alt="现场照片"/>
              <span v-if="r.photos.length>1">{{ (selection[r.id] || 0) + 1 }} / {{ r.photos.length }}</span>
            </button>
            <div v-if="r.photos.length>1" class="thumbs">
              <button v-for="(photo,i) in r.photos" :key="i" :aria-label="`查看第 ${i+1} 张`" :aria-pressed="(selection[r.id] || 0)===i" @click="selection[r.id]=i"><img :src="photo" alt="" loading="lazy"/></button>
            </div>
          </div>
          <div class="testimony">
            <p v-if="r.description">{{ r.description }}</p>
            <p v-else class="muted">{{ r.photos.length ? '仅提交了现场照片' : '暂无补充说明' }}</p>
            <button v-if="canChoose && r.status==='submitted'" type="button" class="choose" :disabled="busy || pending" @click="$emit('select', r.id)"><MarkIcon name="check" :size="17"/>采纳这份回复</button>
          </div>
        </div>
      </article>
    </div>
  </section>
  <dialog ref="viewer" class="lightbox" aria-label="现场照片" @click.self="viewer.close()" @keydown.left.prevent="move(-1)" @keydown.right.prevent="move(1)">
    <template v-if="shown">
      <img :src="shown.photos[slide]" alt="现场照片"/>
      <button class="exit" aria-label="关闭大图" @click="viewer.close()"><MarkIcon name="close"/></button>
      <template v-if="shown.photos.length>1">
        <button class="previous" aria-label="上一张" @click="move(-1)"><MarkIcon name="back"/></button>
        <button class="next" aria-label="下一张" @click="move(1)"><MarkIcon name="arrow"/></button>
        <span>{{ slide+1 }} / {{ shown.photos.length }}</span>
      </template>
    </template>
  </dialog>
</template>
<script setup>
import { computed, reactive, ref, nextTick } from 'vue'
import MarkIcon from '@/components/MarkIcon.vue'
const props = defineProps({post:Object,replies:Array,pending:Boolean,failed:Boolean,busy:Boolean})
defineEmits(['retry','select'])
const compare = ref(false)
const selection = reactive({})
const viewer = ref(null)
const shown = ref(null)
const slide = ref(0)
function photos(value) {
  try {
    const urls = typeof value === 'string' ? JSON.parse(value) : value
    return Array.isArray(urls) ? urls.filter(url => typeof url === 'string' && url).slice(0,5) : []
  } catch { return [] }
}
const reports = computed(() => props.replies.map(r => ({
  ...r,photos:photos(r.images),time:r.submittedAt ? new Date(r.submittedAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}) : ''
})).sort((a,b) => Number(b.status==='selected')-Number(a.status==='selected')))
const canChoose = computed(() => props.post.status==='active' && !reports.value.some(r => r.status==='selected'))
function avatarFallback(e){ e.target.src='/look.svg' }
async function preview(r) {
  shown.value=r
  slide.value=selection[r.id] || 0
  await nextTick()
  viewer.value?.showModal()
}
function move(by) {
  const n=shown.value.photos.length
  slide.value=(slide.value+by+n)%n
  selection[shown.value.id]=slide.value
}
</script>
<style scoped>
.field-log{margin:26px 0 0;container-type:inline-size}
.log-toolbar,.report header,.picked,.choose,.thumbs,.modes{display:flex;align-items:center}
.log-toolbar{justify-content:space-between;gap:8px;margin:0 0 15px}
h2{font-size:18px;letter-spacing:-.03em}small,time,.muted{color:var(--dim);font-size:12px;font-weight:400}h2 small{font-size:15px;margin-left:5px}
.modes{background:#e6ece8;border-radius:12px;padding:3px}
.modes button{border-radius:10px;padding:8px 12px;font-size:13px;color:var(--dim)}.modes button[aria-pressed=true]{background:white;color:var(--pine);box-shadow:0 2px 6px #10331c09;font-weight:650}
.quiet,.report{border:1px solid var(--edge);background:white;border-radius:18px;padding:20px;min-width:0}
.quiet{font-size:14px;color:var(--dim)}.quiet button{color:var(--pine)}
.reports{display:grid;gap:14px}.compare{grid-template-columns:repeat(2,minmax(0,1fr))}
.report{display:flex;flex-direction:column;gap:16px}.report header{gap:11px}.who{flex:1;min-width:0}.who b{font-size:15px;display:block;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}time{display:block;margin-top:3px}
.report header img{border-radius:50%;object-fit:cover}.chosen{border-color:#88beaa}.picked{font-size:13px;gap:3px;color:var(--pine);background:#e6f4ed;border-radius:8px;padding:5px 8px}
.report-body{display:flex;gap:20px;flex:1}.photos{width:52%;flex:none}.cover,.cover img,.thumbs img{width:100%;display:block;object-fit:cover;height:100%}
.cover{position:relative;aspect-ratio:1.55;height:auto;overflow:hidden;border-radius:12px;background:#edf3ef;cursor:zoom-in}
.cover img{position:absolute;inset:0}.cover span,.lightbox span{position:absolute;bottom:10px;right:10px;background:#12322dcc;color:white;padding:4px 9px;font-size:12px;border-radius:14px}
.thumbs{gap:6px;margin-top:8px}.thumbs button{width:min(18%,56px);aspect-ratio:1.35;overflow:hidden;border-radius:7px;opacity:.62}.thumbs [aria-pressed=true]{opacity:1;outline:2px solid var(--pine);outline-offset:1px}
.testimony{display:flex;flex:1;min-width:0;gap:18px;flex-direction:column;justify-content:space-between;align-items:flex-start}
p{font-size:15px;line-height:1.85;white-space:pre-line;overflow-wrap:anywhere;color:#2e4841}
.choose{align-self:flex-end;border-radius:11px;gap:6px;background:var(--pine);color:white;padding:11px 15px;font-size:14px}.choose:hover{background:#005442}.choose:disabled{opacity:.55}
.compare .report{padding:15px}.compare .report-body{flex-direction:column;gap:12px}.compare .photos{width:100%}
@container(max-width:560px){.report-body{flex-direction:column;gap:14px}.photos{width:100%}.compare .report{padding:11px}.compare header{flex-wrap:wrap}.compare header small{display:none}.compare .choose{font-size:12px;padding:9px}.compare p{font-size:14px}}
.lightbox{padding:0;border:none;background:transparent;max-width:100vw;max-height:100vh;width:100vw;height:100vh;outline:0}
.lightbox::backdrop{background:#081b18e8}.lightbox img{position:absolute;inset:0;max-height:85vh;max-width:84vw;margin:auto;object-fit:contain;border-radius:10px}
.lightbox button{position:absolute;top:calc(50% - 22px);width:44px;height:44px;border-radius:50%;background:#ffffff21;display:grid;place-items:center;color:white}.lightbox button:hover{background:#ffffff44}.lightbox .exit{top:22px;right:26px}.previous{left:3%}.next{right:3%}.lightbox span{right:50%;bottom:2%;transform:translateX(50%)}
</style>
