<template>
  <div class="rotation-detail-page">
    <van-nav-bar title="推广详情" left-text="返回" left-arrow @click-left="router.back()" />
    <div class="detail-content">
      <van-image :src="imageUrl" width="100%" fit="contain" />
      <div class="detail-body">
        <h2>{{ title }}</h2>
        <p class="detail-desc">{{ description || '暂无描述' }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const imageUrl = ref('')
const title = ref('')
const description = ref('')

onMounted(() => {
  imageUrl.value = route.query.imageUrl || ''
  title.value = route.query.title || '商家推广'
  description.value = route.query.description || ''
})
</script>

<style scoped>
.rotation-detail-page { min-height: 100vh; background: #f5f5f5; }
.detail-content { margin: 0 15px; background: white; overflow: hidden; border-radius: 20px; border: 1px solid var(--edge); }
.detail-content :deep(.van-image__img) { max-height: 65vh; }
.detail-body { padding: 20px; background: white; overflow-wrap:anywhere; }
.detail-body h2 { margin: 0 0 12px; font-size: 18px; }
.detail-desc { font-size: 14px; color: #666; line-height: 1.6; }
</style>
