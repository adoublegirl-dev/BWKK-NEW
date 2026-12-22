<template>
  <aside class="pc-context">
    <section v-if="closing.length" class="pc-deadlines">
      <h3><MarkIcon name="clock" :size="18"/>即将截止</h3>
      <router-link v-for="item in closing" :key="item.id" :to="'/post/'+item.id">
        <strong>{{ item.title || item.description }}</strong>
        <span>{{ item.time }}<small>{{ item.rewardType === 'voucher' ? '代金券' : item.rewardAmount+' 积分' }}</small></span>
      </router-link>
    </section>
    <section class="pc-explain">
      <img src="/waiting.svg" alt="" width="85" height="60"/>
      <h3>顺路帮个忙</h3>
      <p>选个顺路的地点，在截止前拍照回复。答案被选中后，就能领取奖励。</p>
      <button type="button" @click="$emit('guide')">看看怎么接单 <MarkIcon name="arrow" :size="16"/></button>
    </section>
  </aside>
</template>
<script setup>
import { computed, onActivated, onDeactivated, onMounted, onUnmounted, ref } from 'vue'
import MarkIcon from '@/components/MarkIcon.vue'
const props = defineProps({ posts:{type:Array,required:true} })
defineEmits(['guide'])
const now = ref(Date.now())
let timer
function stop(){clearInterval(timer)}
function start(){stop(); now.value=Date.now(); timer=setInterval(()=>{ now.value=Date.now() },60000)}
onMounted(start)
onActivated(start)
onDeactivated(stop)
onUnmounted(stop)
const closing = computed(() => props.posts.map(p => ({ ...p, mins: Math.ceil((Date.parse(p.deadline)-now.value)/60000) }))
  .filter(p => p.status === 'active' && p.mins > 0 && p.mins <= 1440)
  .sort((a,b) => a.mins-b.mins).slice(0,3)
  .map(p => ({...p, time: '剩余 ' + (p.mins>=60 ? Math.floor(p.mins/60)+' 小时 ' : '') + (p.mins%60 ? p.mins%60+' 分钟' : '')})))
</script>
