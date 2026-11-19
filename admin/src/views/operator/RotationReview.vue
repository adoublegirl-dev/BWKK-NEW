<template>
  <div class="rotation-review-page">
    <h2 style="margin-bottom:20px">轮播广告审核</h2>

    <!-- 统计 -->
    <el-row :gutter="20" style="margin-bottom:20px">
      <el-col :span="6">
        <el-card shadow="hover">
          <div class="stat-item">
            <div class="stat-value">{{ stats.pendingCount || 0 }}</div>
            <div class="stat-label">待审核</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover">
          <div class="stat-item">
            <div class="stat-value">{{ stats.activeCount || 0 }}</div>
            <div class="stat-label">投放中</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover">
          <div class="stat-item">
            <div class="stat-value">{{ stats.totalCount || 0 }}</div>
            <div class="stat-label">总记录</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover">
          <div class="stat-item">
            <div class="stat-value">{{ stats.totalCost || 0 }}</div>
            <div class="stat-label">消耗积分</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 筛选 -->
    <div style="display:flex;gap:12px;margin-bottom:16px">
      <el-select v-model="statusFilter" placeholder="状态" clearable style="width:140px" @change="onFilter">
        <el-option label="全部" value="" />
        <el-option label="待审核" value="pending" />
        <el-option label="超时未审核" value="pending_expired" />
        <el-option label="进行中" value="approved" />
        <el-option label="已拒绝" value="rejected" />
        <el-option label="已下架" value="offline" />
        <el-option label="已过期" value="expired" />
      </el-select>
    </div>

    <!-- 表格 -->
    <el-card>
      <el-table :data="list" v-loading="loading" stripe style="width:100%">
        <el-table-column label="广告图" width="140">
          <template #default="{ row }">
            <el-image :src="row.imageUrl" style="width:100px;height:50px;border-radius:4px" fit="cover"
              :preview-src-list="[row.imageUrl]" preview-teleported />
          </template>
        </el-table-column>
        <el-table-column label="商家" width="120">
          <template #default="{ row }">
            {{ row.merchant?.merchantName || row.merchantId }}
          </template>
        </el-table-column>
        <el-table-column label="展示时间" width="200">
          <template #default="{ row }">
            <div v-if="row.startTime && row.endTime" style="font-size:12px">
              {{ formatTime(row.startTime) }}<br>
              至 {{ formatTime(row.endTime) }}
            </div>
            <span v-else style="color:#999">-</span>
          </template>
        </el-table-column>
        <el-table-column label="跳转" width="80">
          <template #default="{ row }">
            <el-tag v-if="row.linkType === 'post'" size="small">帖子</el-tag>
            <el-tag v-else-if="row.linkType === 'url'" size="small" type="info">链接</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column prop="durationDays" label="时长(天)" width="80" />
        <el-table-column prop="cost" label="消耗积分" width="90" />
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="150">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'pending'" type="success" size="small" @click="handleApprove(row)">
              通过
            </el-button>
            <el-button v-if="row.status === 'pending'" type="danger" size="small" @click="handleReject(row)">
              拒绝
            </el-button>
            <el-button v-if="row.status === 'approved'" type="warning" size="small" @click="handleForceOffline(row)">
              强制下架
            </el-button>
            <span v-if="row.status === 'rejected' && row.rejectReason" style="font-size:12px;color:#999">
              原因: {{ row.rejectReason }}
            </span>
            <span v-if="row.status === 'pending_expired'" style="font-size:12px;color:#999">
              审核超时
            </span>
          </template>
        </el-table-column>
      </el-table>
      <div style="text-align:center;margin-top:16px">
        <el-pagination v-model:current-page="page" :page-size="pageSize" :total="total"
          layout="prev, pager, next" @current-change="onPageChange" />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getRotationReviewList, approveRotation, rejectRotation, forceOfflineRotation } from '../../api/operator'

const list = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const statusFilter = ref('')
const stats = ref({})

const statusMap = {
  pending: '待审核',
  pending_expired: '超时未审核',
  approved: '进行中',
  rejected: '已拒绝',
  offline: '已下架',
  expired: '已过期',
}

const statusTag = (s) => statusTagMap[s] || 'info'
const statusLabel = (s) => statusMap[s] || s

const statusTagMap = {
  pending: 'warning',
  pending_expired: 'info',
  approved: 'success',
  rejected: 'danger',
  offline: 'info',
  expired: 'info',
}

const loadList = async () => {
  loading.value = true
  try {
    const params = { page: page.value, pageSize: pageSize.value }
    if (statusFilter.value) params.status = statusFilter.value
    const res = await getRotationReviewList(params)
    list.value = res.data?.list || res.list || []
    total.value = res.data?.total || res.total || 0
    stats.value = res.data?.stats || res.stats || {}
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

const handleApprove = async (row) => {
  try {
    await ElMessageBox.confirm(`确认通过商家"${row.merchant?.merchantName || ''}"的轮播广告？审核通过后将扣减对应积分。`, '确认通过', { type: 'warning' })
    await approveRotation(row.id)
    ElMessage.success('已审核通过')
    loadList()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e.message || '操作失败')
  }
}

const handleReject = async (row) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入拒绝原因', '拒绝轮播广告', {
      confirmButtonText: '确认拒绝', cancelButtonText: '取消', inputPattern: /.+/, inputErrorMessage: '拒绝原因不能为空'
    })
    await rejectRotation(row.id)
    ElMessage.success('已拒绝')
    loadList()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e.message || '操作失败')
  }
}

const handleForceOffline = async (row) => {
  try {
    await ElMessageBox.confirm('强制下架后广告将不再展示，确定操作吗？', '提示', { type: 'warning' })
    await forceOfflineRotation(row.id)
    ElMessage.success('已强制下架')
    loadList()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e.message || '操作失败')
  }
}

const formatTime = (t) => {
  if (!t) return ''
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}

const onFilter = () => { page.value = 1; loadList() }
const onPageChange = (p) => { page.value = p; loadList() }

onMounted(loadList)
</script>

<style scoped>
.stat-item { text-align: center; padding: 8px 0; }
.stat-value { font-size: 28px; font-weight: 700; color: #333; }
.stat-label { font-size: 13px; color: #999; margin-top: 4px; }
</style>
