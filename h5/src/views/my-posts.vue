<template>
  <div class="my-posts-page">
    <van-nav-bar title="我的发布" left-arrow @click-left="onClickLeft" />
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list v-model:loading="loading" :finished="finished" :finished-text="postList.length ? '已经到底了' : ''" v-model:error="failed" error-text="加载失败，点此重试" :immediate-check="false" @load="onLoad">
        <div class="post-list">
          <div
            v-for="post in postList"
            :key="post.id"
            class="post-item-wrapper"
            @click="goToDetail(post)"
          >
            <PostCard :post="post" :current-user-id="currentUserId" />
            <van-badge
              v-if="post.unreadSubmissions > 0"
              :content="post.unreadSubmissions"
              class="post-badge"
            />
          </div>
        </div>
        <van-empty v-if="postList.length === 0 && finished" description="暂无帖子" />
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useFeed } from '@/utils/useFeed'
import { useRouter } from 'vue-router'
import PostCard from '@/components/PostCard.vue'
import { getMyPosts } from '@/api/user'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()
const currentUserId = computed(() => authStore.userInfo?.id || '')
const { rows:postList, loading, refreshing, finished, failed, onLoad, onRefresh } = useFeed(getMyPosts)


const goToDetail = (post) => router.push(`/post/${post.id}`)
const onClickLeft = () => router.back()
</script>

<style scoped>
.my-posts-page { min-height: 100vh; background: #f5f5f5; }
.post-list { padding: 12px; }
.post-item-wrapper {
  position: relative;
}
.post-badge {
  position: absolute;
  top: -5px;
  right: 8px;
}
</style>
