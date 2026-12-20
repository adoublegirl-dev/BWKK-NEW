<template>
  <main class="credit-page">
    <van-nav-bar title="信用分" left-arrow @click-left="router.back()" />
    <div class="scores">
      <button v-for="t in tabs" :key="t.key" :aria-pressed="type===t.key" @click="type=t.key">{{ t.label }}<strong>{{ auth.userInfo?.[t.key+'Credit'] ?? '—' }}</strong></button>
    </div>
    <Records :key="type" :fetch-rows="params => getCredit({ ...params, type })" empty="暂无信用变化" v-slot="{ item }">
      <van-cell :title="item.reason || '信用变更'" :label="new Date(item.createdAt).toLocaleString()" :value="(item.change>0 ? '+' : '') + item.change" />
    </Records>
  </main>
</template>
<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { getCredit } from '@/api/payment'
import Records from '@/components/Records.vue'
import { useAuthStore } from '@/stores/auth'
const router = useRouter()
const auth = useAuthStore()
const type = ref(router.currentRoute.value.query.type === 'doer' ? 'doer' : 'poster')
const tabs = [{ key:'poster', label:'发单信用' },{ key:'doer', label:'接单信用' }]
</script>
<style scoped>
.scores { display:flex; gap:12px; margin:8px 16px }
.scores button { flex:1; padding:18px 12px; font-size:14px; color:var(--dim); border-radius:20px; background:white; border:1px solid var(--edge) }
.scores [aria-pressed=true] { background:var(--pine); color:white }
strong { display:block; font-size:32px; margin-top:7px }
</style>
