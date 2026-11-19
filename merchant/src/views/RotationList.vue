<template>
  <div class="rotation-list-page">
    <!-- 统计卡片 -->
    <el-row :gutter="20" style="margin-bottom: 20px;">
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="stat-item">
            <div class="stat-value">{{ stats.activeCount || 0 }}</div>
            <div class="stat-label">进行中</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="stat-item">
            <div class="stat-value">{{ stats.pendingCount || 0 }}</div>
            <div class="stat-label">审核中</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <div class="stat-item">
            <div class="stat-value">{{ stats.totalCount || 0 }}</div>
            <div class="stat-label">累计投放</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 操作栏 -->
    <div class="table-toolbar">
      <el-button type="primary" @click="router.push('/rotation/create')">
        <el-icon><Plus /></el-icon> 创建轮播广告
      </el-button>
      <div style="flex:1" />
      <el-select v-model="statusFilter" placeholder="状态筛选" clearable style="width:140px" @change="onFilter">
        <el-option label="全部" value="" />
        <el-option label="审核中" value="pending" />
        <el-option label="进行中" value="active" />
        <el-option label="已拒绝" value="rejected" />
        <el-option label="已下架" value="offline" />
        <el-option label="已过期" value="expired" />
      </el-select>
    </div>

    <!-- 表格 -->
    <el-card>
      <el-table :data="list" v-loading="loading" stripe style="width:100%">
        <el-table-column label="广告图" width="160">
          <template #default="{ row }">
            <el-image
              :src="row.imageUrl"
              style="width:120px;height:60px;border-radius:4px"
              fit="cover"
              :preview-src-list="[row.imageUrl]"
              preview-teleported
            />
          </template>
        </el-table-column>
        <el-table-column prop="linkType" label="跳转类型" width="100">
          <template #default="{ row }">
            <el-tag v-if="row.linkType === 'post'" size="small">关联帖子</el-tag>
            <el-tag v-else-if="row.linkType === 'url'" size="small" type="info">外部链接</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="投放时长" width="120">
          <template #default="{ row }">
            {{ row.durationDays || 7 }}天
          </template>
        </el-table-column>
        <el-table-column label="剩余" width="100">
          <template #default="{ row }">
            <span v-if="row.status === 'active' && row.remainingDays !== undefined">
              {{ row.remainingDays }}天
            </span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column prop="cost" label="消耗积分" width="100" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'approved'"
              link
              type="info"
              size="small"
              @click="router.push(`/rotation/view/${row.id}`)">
              查看
            </el-button>
            <el-button
              v-if="row.status === 'pending' || row.status === 'rejected'"
              link
              type="primary"
              size="small"
              @click="router.push(`/rotation/edit/${row.id}`)">
              {{ row.status === 'rejected' ? '重新提交' : '编辑' }}
            </el-button>
            <el-button
              v-if="row.status === 'approved'"
              link
              type="warning"
              size="small"
              @click="handleOffline(row)">
              下架
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <div style="text-align:center;margin-top:16px">
        <el-pagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="total"
          layout="prev, pager, next"
          @current-change="onPageChange"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getRotationList, offlineRotation } from '../api/rotation'

const router = useRouter()

const list = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const statusFilter = ref('')
const stats = ref({})

const statusTagType = (status) => {
  const map = { pending: 'warning', approved: 'success', rejected: 'danger', offline: 'info', expired: 'info' }
  return map[status] || 'info'
}
const statusText = (status) => {
  const map = { pending: '审核中', approved: '已上线', rejected: '已拒绝', offline: '已下架', expired: '已过期' }
  return map[status] || status
}

const loadList = async () => {
  loading.value = true
  try {
    const params = { page: page.value, pageSize: pageSize.value }
    if (statusFilter.value) params.status = statusFilter.value
    const res = await getRotationList(params)
    list.value = res.data?.list || res.data || []
    total.value = res.data?.total || 0
    stats.value = res.data?.stats || {}
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

const handleOffline = async (row) => {
  try {
    await ElMessageBox.confirm('下架后广告将不再展示，确定下架吗？', '提示', { type: 'warning' })
    await offlineRotation(row.id)
    ElMessage.success('已下架')
    loadList()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e.message || '操作失败')
  }
}

const onFilter = () => { page.value = 1; loadList() }
const onPageChange = (p) => { page.value = p; loadList() }

onMounted(loadList)
</script>

<style scoped>
.stat-item { text-align: center; padding: 8px 0; }
.stat-value { font-size: 28px; font-weight: 700; color: #333; }
.stat-label { font-size: 13px; color: #999; margin-top: 4px; }
.table-toolbar { display: flex; align-items: center; margin-bottom: 16px; gap: 12px; }
</style>
