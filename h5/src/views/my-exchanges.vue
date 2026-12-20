<template>
  <main class="exchange-page">
    <van-nav-bar title="兑换记录" left-arrow @click-left="router.back()" />
    <van-cell-group inset><van-cell title="我的代金券" icon="coupon-o" to="/my/vouchers" is-link /></van-cell-group>
    <Records :fetch-rows="getExchangeRecords" empty="还没有兑换记录" v-slot="{item}">
      <van-cell center :title="item.productName || (item.type === 'voucher' ? '代金券' : '商品兑换')" :label="new Date(item.createdAt).toLocaleString()">
        <template #icon><van-image v-if="item.productImage" width="48" height="48" radius="10" fit="cover" :src="item.productImage" style="margin-right:12px"/></template>
        <b>{{ item.pointsCost }} 积分</b><small>{{ labels[item.status] || '查看记录' }}</small>
      </van-cell>
    </Records>
  </main>
</template>
<script setup>
import { useRouter } from 'vue-router'
import { getExchangeRecords } from '@/api/shop'
import Records from '@/components/Records.vue'
const router = useRouter()
const labels = { valid:'有效', used:'已使用', expired:'已过期', refunded:'已退回' }
</script>
<style scoped>
b { color:var(--amber) } small { display:block; font-weight:400; color:var(--dim) }
</style>
