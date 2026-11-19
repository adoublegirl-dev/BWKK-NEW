<template>
  <div class="home-page">
    <!-- 顶部搜索栏 -->
    <div class="search-header">
      <van-search
        v-model="searchKeyword"
        placeholder="搜索帖子"
        shape="round"
        @search="onSearch"
      />
      <van-icon name="location-o" class="location-icon" @click="refreshLocation" />
      <van-icon name="user-o" class="user-icon" @click="goToProfile" />
    </div>

    <!-- 位置信息 -->
    <div v-if="currentLocation" class="location-bar">
      <van-icon name="location" color="#07c160" />
      <span class="location-text">{{ currentLocation.name || '当前位置' }}</span>
      <span v-if="locationLoading" class="location-loading">定位中...</span>
    </div>


    <!-- 一级Tab：全部帖子 / 商家帖子 -->
    <div class="main-tabs">
      <div
        :class="['main-tab', { active: activeTab === 'all' }]"
        @click="onMainTabChange('all')"
      >全部帖子</div>
      <div
        :class="['main-tab', { active: activeTab === 'merchant' }]"
        @click="onMainTabChange('merchant')"
      >商家帖子</div>
    </div>

    <!-- 二级排序栏（仅"全部帖子"时显示） -->
    <div v-if="activeTab === 'all'" class="sort-bar">
      <div
        v-for="item in sortOptions"
        :key="item.value"
        :class="['sort-item', { active: currentSort === item.value }]"
        @click="onSortChange(item.value)"
      >
        <van-icon :name="item.icon" />
        <span>{{ item.label }}</span>
      </div>
    </div>

    <!-- 商家tab提示（仅"商家帖子"时显示） -->
    <div v-if="activeTab === 'merchant'" class="merchant-tab-hint">
      <van-icon name="location" color="#07c160" />
      <span>已按商家距离由近到远排序</span>
    </div>

    <!-- 商家轮播广告 -->
    <RotationSwipe v-if="activeTab === 'merchant'" />

    <!-- 帖子列表 -->
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="onLoad"
      >
        <div class="post-list">
          <PostCard
            v-for="post in postList"
            :key="post.id"
            :post="post"
            :user-location="currentLocation"
            :current-user-id="currentUserId"
            @click="goToDetail(post)"
          />
        </div>

        <van-empty v-if="postList.length === 0 && !loading" description="暂无帖子" />
      </van-list>
    </van-pull-refresh>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onActivated, onDeactivated, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { showToast, showSuccessToast, showFailToast } from 'vant'
import PostCard from '@/components/PostCard.vue'
import RotationSwipe from '@/components/RotationSwipe.vue'
import { getPosts } from '@/api/post'
import { useAuthStore } from '@/stores/auth'

defineOptions({ name: 'Home' })

const router = useRouter()
const route = useRoute()

const searchKeyword = ref('')
const postList = ref([])
const isSearching = ref(false)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const currentLocation = ref(null)
const locationLoading = ref(false)
const locationAttempted = ref(false)
const page = ref(1)
const authStore = useAuthStore()
const currentUserId = computed(() => authStore.userInfo?.id || '')

const activeTab = ref('all')
const currentSort = ref('latest')

let isLoading = false

const sortOptions = [
  { label: '最新', value: 'latest', icon: 'clock-o' },
  { label: '赏金', value: 'reward', icon: 'gold-coin-o' },
  { label: '距离', value: 'nearest', icon: 'location-o' },
]

const getRequestParams = () => {
  const params = {
    page: page.value,
    pageSize: 10,
    keyword: searchKeyword.value || undefined,
    latitude: currentLocation.value?.latitude,
    longitude: currentLocation.value?.longitude,
  }
  if (activeTab.value === 'merchant') {
    params.sort = 'nearest'
    params.postType = 'merchant'
  } else {
    params.sort = currentSort.value
  }
  return params
}

const loadPosts = async () => {
  if (isLoading) return
  isLoading = true
  try {
    const params = getRequestParams()
    const res = await getPosts(params)
    const list = Array.isArray(res) ? res : (res.list || [])
    if (isSearching.value) {
      if (list.length > 0) {
        showSuccessToast(`搜索完成，共 ${list.length} 条结果`)
      } else {
        showToast('未找到相关帖子')
      }
      isSearching.value = false
    }
    if (page.value === 1) {
      postList.value = list
    } else {
      postList.value.push(...list)
    }
    if (list.length < 10) {
      finished.value = true
    }
    page.value++
  } catch (error) {
    if (isSearching.value) {
      showFailToast('搜索失败，请重试')
      isSearching.value = false
    }
    if (error.response?.status !== 401) {
      showFailToast('加载失败')
    }
    finished.value = true
  } finally {
    isLoading = false
    loading.value = false
    refreshing.value = false
  }
}

const resetAndLoad = () => {
  page.value = 1
  postList.value = []
  finished.value = false
  loading.value = false
  isLoading = false
  nextTick(() => { loadPosts() })
}

const onRefresh = () => { resetAndLoad() }
const onLoad = () => { loadPosts() }

const onSearch = () => {
  if (!searchKeyword.value.trim()) return
  isSearching.value = true
  resetAndLoad()
}

const onMainTabChange = (tab) => {
  if (activeTab.value === tab) return
  activeTab.value = tab
  resetAndLoad()
}

const onSortChange = (sort) => {
  if (sort === 'nearest' && !currentLocation.value) {
    showToast('请先开启定位权限')
    return
  }
  if (currentSort.value === sort) return
  currentSort.value = sort
  resetAndLoad()
}

const goToDetail = (post) => { router.push(`/post/${post.id}`) }
const goToProfile = () => { router.push('/profile') }

onActivated(() => {
  if (route.query.refresh === '1') {
    window.history.replaceState({}, '', '/')
    nextTick(() => { onRefresh() })
  }
})

const onHomeRefresh = () => {
  activeTab.value = 'all'
  currentSort.value = 'latest'
  onRefresh()
}

onMounted(() => {
  window.addEventListener('home-refresh', onHomeRefresh)
  if (!locationAttempted.value) {
    getCurrentLocation()
  }
  if (route.query.refresh === '1') {
    window.history.replaceState({}, '', '/')
    nextTick(() => { onRefresh() })
  }
})

onDeactivated(() => {
  window.removeEventListener('home-refresh', onHomeRefresh)
})

const getCurrentLocation = async (force = false) => {
  if (locationAttempted.value && !currentLocation.value && !force) return
  locationLoading.value = true
  locationAttempted.value = true
  try {
    const position = await getBrowserLocation()
    currentLocation.value = {
      latitude: position.latitude,
      longitude: position.longitude,
      name: '定位中...'
    }
    if (window.AMap) {
      window.AMap.plugin(['AMap.Geocoder'], () => {
        try {
          const geocoder = new window.AMap.Geocoder()
          geocoder.getAddress([position.longitude, position.latitude], (status, result) => {
            if (status === 'complete' && result.regeocode) {
              currentLocation.value = {
                ...currentLocation.value,
                name: result.regeocode.formattedAddress || '当前位置'
              }
            } else {
              currentLocation.value = { ...currentLocation.value, name: '当前位置' }
            }
          })
        } catch (e) {
          currentLocation.value = { ...currentLocation.value, name: '当前位置' }
        }
      })
    }
  } catch (error) {
    console.warn('定位失败:', error.message || error.code)
    if (force) {
      showToast('定位失败，请检查定位权限')
    }
  } finally {
    locationLoading.value = false
  }
}

const getBrowserLocation = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('浏览器不支持定位'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (error) => {
        if (error.code === error.TIMEOUT || error.code === error.POSITION_UNAVAILABLE) {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
            (err) => reject(err),
            { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 }
          )
        } else {
          reject(error)
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  })
}

const refreshLocation = () => { getCurrentLocation(true) }
</script>

<style scoped>
.home-page { min-height: 100vh; background: #f5f5f5; }
.search-header { display: flex; align-items: center; padding: 8px 12px; background: white; }
.search-header :deep(.van-search) { flex: 1; padding: 0; }
.location-icon { font-size: 24px; color: #07c160; margin-left: 12px; padding: 8px; }
.user-icon { font-size: 24px; color: #666; margin-left: 8px; padding: 8px; }
.location-bar { display: flex; align-items: center; padding: 8px 16px; background: white; border-top: 1px solid #f0f0f0; font-size: 13px; color: #666; }
.location-text { margin-left: 4px; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.location-loading { color: #999; font-size: 12px; }
.main-tabs { display: flex; position: relative; background: white; border-bottom: 1px solid #f0f0f0; }
.main-tab { flex: 1; text-align: center; padding: 12px 0; font-size: 15px; color: #666; cursor: pointer; transition: color 0.2s; position: relative; z-index: 1; }
.main-tab.active { color: #07c160; font-weight: 600; }
.main-tab.active::after { content: ''; position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); width: 24px; height: 3px; background: #07c160; border-radius: 2px; }
.sort-bar { display: flex; padding: 8px 16px; background: white; gap: 8px; border-bottom: 1px solid #f0f0f0; }
.sort-item { display: flex; align-items: center; gap: 4px; padding: 6px 14px; border-radius: 16px; font-size: 13px; color: #666; background: #f5f5f5; cursor: pointer; transition: all 0.2s; }
.sort-item.active { color: #07c160; background: rgba(7, 193, 96, 0.1); font-weight: 500; }
.merchant-tab-hint { display: flex; align-items: center; gap: 4px; padding: 8px 16px; background: white; border-bottom: 1px solid #f0f0f0; font-size: 12px; color: #999; }
:deep(.rotation-swipe) {
  margin: 0 0 8px;
  border-radius: 0;
  overflow: hidden;
}
:deep(.rotation-swipe) {
  margin: 0 0 8px;
  border-radius: 0;
  overflow: hidden;
}
.post-list { padding: 12px; }
</style>
