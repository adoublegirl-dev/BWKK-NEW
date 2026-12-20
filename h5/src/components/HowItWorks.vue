<template>
  <van-popup v-model:show="show" round closeable teleport="body" class="how-popup" @closed="step = 0">
    <section class="how" role="region" aria-label="使用指引">
      <div class="scene"><img src="/look.svg" alt="" /></div>
      <div class="how-body">
        <div class="roles"><button v-for="(role,i) in ['我想请人看','我能顺路看']" :key="role" :aria-pressed="step === i" @click="step=i">{{ role }}</button></div>
        <ol><li v-for="s in steps[step]" :key="s[1]"><MarkIcon :name="s[0]"/><div><b>{{ s[1] }}</b><p>{{ s[2] }}</p></div></li></ol>
        <p class="respect">只拍公共场景，避开人脸、门牌和私人信息。</p>
        <button class="bw-primary" @click="start">{{ step ? '去广场看看' : '发布一个需求' }}<MarkIcon name="arrow" :size="18"/></button>
      </div>
    </section>
  </van-popup>
</template>
<script setup>
import {ref} from 'vue'
import {useRouter} from 'vue-router'
import MarkIcon from './MarkIcon.vue'
const show = defineModel({ type:Boolean, default:false })
const step = ref(0)
const router = useRouter()
const steps = [
  [['pin','想看哪里？','选个地点，写清想确认的事，比如「北门还排队吗？」'],['clock','等一份现场回复','设置截止时间和悬赏积分，等路过的人接单。'],['check','看过再确认','在「我的帖子」查看回复，选中满意的一份后结算。']],
  [['compass','找一件顺路的事','按距离找需求，先看地点和截止时间，再接单。'],['camera','把现场带回来','在「接单」里提交照片和说明，记得在截止前完成。'],['coin','查看结果','回复被选中后，去「我的」查看奖励和积分明细。']]
]
function start(){show.value=false;router.push(step.value?'/':'/post/create')}
</script>
<style scoped>
.scene{height:114px;background:#f8ecd1 url('/riverside.svg') center 49% /cover;display:flex;align-items:center;padding:24px}
.scene img{width:56px;padding:6px;background:#fffdf2;border-radius:20px;transform:rotate(-9deg)}
.how-body{padding:18px 22px 22px}.roles{display:flex;border-radius:14px;padding:4px;background:var(--fog)}
.roles button{flex:1;padding:10px 0;font-size:14px;border-radius:11px;color:var(--dim)}.roles [aria-pressed=true]{background:white;box-shadow:0 2px 6px #31453213;color:var(--pine);font-weight:700}
li{display:flex;gap:16px;margin:20px 0;line-height:1.55;font-size:15px}li svg{flex:none;color:var(--pine);margin-top:2px}
p{color:var(--dim);font-size:13px;margin-top:3px}.respect{border-top:1px solid var(--edge);padding:13px 0;font-size:12px}.bw-primary{width:100%}
</style>
