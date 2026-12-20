<template>
  <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
    <van-list v-model:loading="loading" v-model:error="failed" error-text="加载失败，点此重试" :immediate-check="false" :finished="finished" :finished-text="rows.length ? '已经到底了' : ''" @load="onLoad">
      <div v-if="rows.length" class="records">
        <slot v-for="item in rows" :key="item.id" :item="item" />
      </div>
      <van-empty v-if="finished && !rows.length" :description="empty" />
    </van-list>
  </van-pull-refresh>
</template>
<script setup>
import { useFeed } from '@/utils/useFeed'
const props = defineProps({ fetchRows:{type:Function,required:true}, empty:String })
const { rows, loading, refreshing, failed, finished, onLoad, onRefresh } = useFeed(props.fetchRows)
</script>
<style scoped>
.records { border:1px solid var(--edge); margin:16px; background:white; border-radius:19px; overflow:hidden }
.records :deep(.van-cell__title) { flex:3; overflow-wrap:anywhere }
.records :deep(.van-cell__value) { white-space:nowrap; min-width:75px; font-weight:600 }
</style>
