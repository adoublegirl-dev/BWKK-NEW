<template>
  <main class="points-page">
    <van-nav-bar title="积分明细" left-arrow @click-left="router.back()" />
    <section class="points-header">
      <span>可用积分</span><strong>{{ auth.userInfo ? auth.availablePoints : '—' }}</strong>
      <span>总积分 {{ auth.userInfo?.totalPoints ?? '—' }}　·　冻结 {{ auth.userInfo?.frozenPoints ?? '—' }}</span>
    </section>
    <Records :fetch-rows="getPoints" empty="暂无积分记录" v-slot="{item}">
      <van-cell :title="item.description || typeMap[item.type] || '积分变动'" :label="new Date(item.createdAt).toLocaleString()">
        <b :class="{income:isIncome(item)}">{{ isIncome(item) ? '+' : '−' }}{{ item.amount }}</b>
      </van-cell>
    </Records>
  </main>
</template>
<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { getPoints } from '@/api/payment'
import Records from '@/components/Records.vue'
const router = useRouter()
const auth = useAuthStore()
onMounted(() => auth.fetchUserInfo().catch(() => {}))
const typeMap = { freeze:'冻结积分', unfreeze:'解冻积分', earn:'获得积分', spend:'消费积分', refund:'退还积分', compensate:'补偿积分' }
const isIncome = item => ['earn','refund','compensate','unfreeze','recharge'].includes(item.type)
</script>
<style scoped>
.points-header { font-size:14px } strong { display:block; font-size:38px; margin:6px 0 }
b { color:var(--amber) } .income { color:var(--pine) }
</style>
