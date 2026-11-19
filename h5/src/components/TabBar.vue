<template>
  <van-tabbar v-model="active" route>
    <van-tabbar-item icon="home-o" name="home" to="/">首页</van-tabbar-item>
    <van-tabbar-item name="publish" @click="onPublishClick">
      <template #icon>
        <div class="publish-btn">
          <van-icon name="plus" />
        </div>
      </template>
      <span class="publish-label">发布</span>
    </van-tabbar-item>
    <van-tabbar-item icon="user-o" name="profile" to="/profile" :dot="orderRedDot">我的</van-tabbar-item>
  </van-tabbar>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { showConfirmDialog } from 'vant'

const props = defineProps({
  orderRedDot: {
    type: Boolean,
    default: false
  }
})

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

// 使用 name 字符串匹配，与 van-tabbar-item 的 name 一致
const active = ref('home')

// 根据路由设置激活状态
watch(() => route.path, (path) => {
  if (path === '/') {
    active.value = 'home'
  } else if (path === '/profile') {
    active.value = 'profile'
  } else {
    active.value = ''
  }
}, { immediate: true })

// 发布点击
const onPublishClick = () => {
  if (!authStore.isLoggedIn) {
    showConfirmDialog({
      title: '提示',
      message: '请先登录后再发布需求',
      confirmButtonText: '去登录',
      cancelButtonText: '取消'
    }).then(() => {
      router.push('/login')
    }).catch(() => {})
    active.value = ''
    return
  }
  router.push('/post/create')
  // 发布页返回后恢复之前的激活状态
  setTimeout(() => {
    if (route.path === '/') active.value = 'home'
    else if (route.path === '/profile') active.value = 'profile'
  }, 300)
}
</script>

<style scoped>
.publish-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  background: linear-gradient(135deg, #07c160, #10b981);
  color: white;
  border-radius: 50%;
  box-shadow: 0 2px 8px rgba(7, 193, 96, 0.3);
  margin-top: -8px;
}

.publish-btn .van-icon {
  font-size: 20px;
}

.publish-label {
  display: block;
  margin-top: 2px;
}

/* 确保 tabbar 不会裁切发布按钮上浮的部分 */
:deep(.van-tabbar) {
  overflow: visible;
  padding-top: 4px;
}

:deep(.van-tabbar-item:nth-child(2)) {
  color: #07c160;
}

/* 让发布按钮的图标区域有足够空间 */
:deep(.van-tabbar-item:nth-child(2) .van-tabbar-item__icon) {
  height: auto;
  font-size: inherit;
}
</style>
