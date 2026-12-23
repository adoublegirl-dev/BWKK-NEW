<template>
  <main class="merchant-desk">
    <section class="business-panel shop-head">
      <div class="store-symbol"><MarkIcon name="store" :size="30"/></div>
      <div class="shop-title"><h2>{{ info.merchantName || info.nickname }}</h2>
        <p v-if="info.merchantDesc">{{ info.merchantDesc }}</p>
        <p>可用积分 <strong>{{ balance }}</strong></p>
      </div>
      <router-link to="/merchant/redeem" class="bw-primary"><van-icon name="scan" size="20"/>核销代金券</router-link>
    </section>
    <section class="business-panel">
      <header><h2>代金券批次</h2><button @click="$emit('reload')" :disabled="loading"><MarkIcon name="refresh" :size="15"/>刷新</button></header>
      <p v-if="loading" class="note">正在读取批次…</p>
      <p v-else-if="failed" class="note">批次加载失败，请重新刷新。</p>
      <RecordWindow v-else-if="batches.length" :initial="batches" :fetch-page="getMerchantBatches" label="代金券批次" v-slot="{rows:visibleRows}">
        <table>
          <thead><tr><th>批次名称</th><th>面值</th><th>已发 / 总量</th><th>剩余</th><th>状态</th></tr></thead>
          <tbody><tr v-for="b in visibleRows" :key="b.id">
            <td>{{ b.name }}</td><td>{{ b.faceValue }} 积分</td><td>{{ b.distributedQty }} / {{ b.totalQuantity }}</td><td>{{ b.remainingQty }}</td>
            <td><span :class="{active:b.status==='active'}">{{ status[b.status] || b.status }}</span></td>
          </tr></tbody>
        </table>
    </RecordWindow>
      <div v-else class="note"><MarkIcon name="ticket" :size="26"/><b>暂无代金券批次</b><p>在商家后台创建批次后，可以在这里查看发放进度。</p></div>
    </section>
    <RedeemRecords :records="records" :failed="failed" :loading="loading"/>
  </main>
</template>
<script setup>
import RecordWindow from './RecordWindow.vue'
import { getMerchantBatches } from '@/api/shop'
import MarkIcon from '@/components/MarkIcon.vue'
import RedeemRecords from './RedeemRecords.vue'
defineProps({info:Object,balance:Number,batches:Array,records:Array,loading:Boolean,failed:Boolean})
defineEmits(['reload'])
const status={active:'有效',disabled:'停用',expired:'已过期'}
</script>
<style scoped>
.shop-head{display:flex;align-items:center;gap:18px;background:linear-gradient(110deg,#e5f3eb,#fff 80%)}
.store-symbol{display:grid;place-items:center;background:#fff;border:1px solid #d4e8de;color:var(--pine);width:64px;height:64px;flex:none;border-radius:18px}
.shop-title p:first-of-type{max-height:4.8em;overflow:auto}.shop-title{flex:1;min-width:0;overflow-wrap:anywhere}.shop-title h2{font-size:21px}.shop-title p{font-size:14px;color:var(--dim);line-height:1.6;margin-top:4px}.shop-title strong{color:var(--pine);margin-left:4px}
.active{padding:4px 10px;border-radius:8px;background:#e6f5ec;font-size:13px;color:var(--pine)}
</style>
