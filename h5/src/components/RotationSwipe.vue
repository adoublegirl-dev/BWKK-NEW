<template>
  <div v-if="ads.length > 0" class="rotation-swipe">
    <van-swipe :autoplay="4000" indicator-color="#07c160" :height="160">
      <van-swipe-item v-for="ad in ads" :key="ad.id" @click="onSwipeClick(ad)">
        <div class="swipe-item" :style="{ backgroundImage: `url(${ad.imageUrl})` }">
          <div class="swipe-overlay">
            <span class="swipe-title">{{ ad.title || '商家推广' }}</span>
          </div>
        </div>
      </van-swipe-item>
    </van-swipe>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getActiveRotations } from '@/api/rotation'

const router = useRouter()
const ads = ref([])

const loadAds = async () => {
  try {
    const res = await getActiveRotations()
    ads.value = Array.isArray(res) ? res : (Array.isArray(res.data) ? res.data : (res.data?.list || res.list || []))
  } catch (e) {
    // 静默失败，不阻塞首页加载
    ads.value = []
  }
}

const onSwipeClick = (ad) => {
  if (ad.linkPostId) {
    // 有关联帖子 -> 跳帖子详情
    router.push(`/post/${ad.linkPostId}`)
  } else if (ad.linkUrl) {
    // 有关联外链 -> 新窗口打开
    window.open(ad.linkUrl, '_blank')
  } else {
    // 无关联 -> 进入推广详情页
    router.push({
      path: '/rotation-detail',
      query: { id: ad.id, title: ad.title, description: ad.description, imageUrl: ad.imageUrl }
    })
  }
}

onMounted(loadAds)
</script>

<style scoped>
.rotation-swipe {
  margin: 0 0 8px;
  border-radius: 0;
  overflow: hidden;
}
.swipe-item {
  width: 100%;
  height: 160px;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  position: relative;
}
.swipe-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 8px 12px;
  background: linear-gradient(transparent, rgba(0,0,0,0.5));
  color: white;
  font-size: 14px;
}
.swipe-title {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

