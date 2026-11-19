<template>
  <div class="operator-dashboard">
    <h2 style="margin-bottom: 20px">运营数据概览</h2>

    <!-- 统计卡片 -->
    <el-row :gutter="20">
      <el-col :span="8" v-for="card in statCards" :key="card.label">
        <el-card shadow="hover" style="margin-bottom: 20px">
          <div class="stat-card-body">
            <div>
              <div class="stat-value">{{ card.value }}</div>
              <div class="stat-label">{{ card.label }}</div>
            </div>
            <el-icon :size="40" :style="{ color: card.color }">
              <component :is="card.icon" />
            </el-icon>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 第二行：更精细的数据 -->
    <el-row :gutter="20">
      <el-col :span="6" v-for="card in statCards2" :key="card.label">
        <el-card shadow="hover" style="margin-bottom: 20px">
          <div class="stat-card-body">
            <div>
              <div class="stat-value">{{ card.value }}</div>
              <div class="stat-label">{{ card.label }}</div>
            </div>
            <el-icon :size="36" :style="{ color: card.color }">
              <component :is="card.icon" />
            </el-icon>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { getDashboard } from '../../api/operator'

const dashboard = ref({
  totalUsers: 0,
  todayUsers: 0,
  totalPosts: 0,
  activePosts: 0,
  totalOrders: 0,
  completedOrders: 0,
})

const statCards = computed(() => [
  { label: '总用户数', value: dashboard.value.totalUsers, icon: 'User', color: '#409eff' },
  { label: '今日新增', value: dashboard.value.todayUsers, icon: 'UserFilled', color: '#67c23a' },
  { label: '完成订单', value: dashboard.value.completedOrders, icon: 'CircleCheck', color: '#67c23a' },
])

const statCards2 = computed(() => [
  { label: '总帖子数', value: dashboard.value.totalPosts, icon: 'Document', color: '#e6a23c' },
  { label: '活跃帖子', value: dashboard.value.activePosts, icon: 'Promotion', color: '#f56c6c' },
  { label: '总订单数', value: dashboard.value.totalOrders, icon: 'List', color: '#909399' },
  { label: '今日注册', value: dashboard.value.todayUsers, icon: 'TrendCharts', color: '#409eff' },
])

onMounted(async () => {
  try {
    const res = await getDashboard()
    dashboard.value = res.data
  } catch {
    // 错误在拦截器中处理
  }
})
</script>

<style scoped>
.operator-dashboard {
  padding: 0;
}

.stat-card-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #333;
}

.stat-label {
  font-size: 14px;
  color: #999;
  margin-top: 4px;
}
</style>
