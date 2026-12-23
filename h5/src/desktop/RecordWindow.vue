<template>
  <div class="record-window" tabindex="0" role="region" :aria-label="label">
    <slot :rows="rows" />
    <button v-if="more" class="more" :disabled="loading" @click="nextPage">
      {{ loading ? '读取中…' : failed ? '读取失败，点击重试' : '加载更多' }}
    </button>
  </div>
</template>
<script setup>
import { ref, watch } from 'vue'
const props = defineProps({ initial:Array, fetchPage:Function, label:String, pageSize:{type:Number,default:10} })
const rows = ref([])
const loading = ref(false)
const more = ref(false)
const failed = ref(false)
let page = 1
let version = 0
watch(() => props.initial, list => {
  version++
  page = 1
  rows.value = list || []
  more.value = rows.value.length === props.pageSize
  failed.value = loading.value = false
}, { immediate:true })
async function nextPage() {
  if (loading.value || !more.value) return
  const stamp = version
  loading.value = true
  failed.value = false
  try {
    const data = await props.fetchPage({page:page+1, pageSize:props.pageSize})
    if (stamp !== version) return
    const list = Array.isArray(data) ? data : data.list
    const ids = new Set(rows.value.map(item => item.id))
    const extra = list.filter(item => !ids.has(item.id))
    rows.value = rows.value.concat(extra)
    more.value = extra.length > 0 && list.length === props.pageSize
    page++
  } catch {
    if (stamp === version) failed.value = true
  } finally {
    if (stamp === version) loading.value = false
  }
}
</script>
<style scoped>
.record-window { max-height:clamp(185px,30vh,262px); overflow:auto; scrollbar-width:thin; scrollbar-color:#b6c9c0 transparent; border-radius:10px }
.record-window :deep(th) { position:sticky; top:0; z-index:1 }
.record-window :deep(td:first-child) { overflow-wrap:anywhere }
.more { display:block; width:100%; padding:12px; font-size:13px; color:var(--pine); border-top:1px solid var(--edge) }
.more:hover { background:#f4f8f5 }
</style>
