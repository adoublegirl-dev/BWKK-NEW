<template>
  <section class="business-panel">
    <header><h2>近期核销</h2><span v-if="records.length">按核销时间倒序</span></header>
    <p v-if="loading" class="note">正在读取记录…</p>
    <p v-else-if="failed" class="note">核销记录读取失败，请稍后重试。</p>
    <RecordWindow v-else-if="records.length" :initial="records" :fetch-page="getRedeemHistory" label="核销记录" v-slot="{rows:visibleRows}">
        <table>
        <thead><tr><th>代金券</th><th>兑换码</th><th>面值</th><th>核销时间</th></tr></thead>
        <tbody><tr v-for="r in visibleRows" :key="r.id">
          <td>{{ r.batch?.name || '代金券' }}</td><td>{{ mask(r.redeemCode) }}</td><td>{{ r.faceValue }} 积分</td>
          <td>{{ new Date(r.redeemedAt).toLocaleString('zh-CN',{hour12:false}) }}</td>
        </tr></tbody>
      </table>
    </RecordWindow>
    <div v-else class="note"><MarkIcon name="clock" :size="24"/><b>暂无核销记录</b><p>核销成功后，券名、面值和时间会显示在这里。</p></div>
  </section>
</template>
<script setup>
import RecordWindow from './RecordWindow.vue'
import { getRedeemHistory } from '@/api/shop'
import MarkIcon from '@/components/MarkIcon.vue'
defineProps({records:Array,failed:Boolean,loading:Boolean})
function mask(code){return code?.length>=8 ? code.slice(0,2)+'••••'+code.slice(-2) : '••••'}
</script>
