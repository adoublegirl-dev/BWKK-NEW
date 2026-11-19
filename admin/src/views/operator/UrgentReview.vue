<template>
  <div class="urgent-review-page">
    <h2 style="margin-bottom:20px">加急帖子审核</h2>

    <!-- 筛选 -->
    <div style="display:flex;gap:12px;margin-bottom:16px">
      <el-select v-model="statusFilter" placeholder="状态" clearable style="width:140px" @change="onFilter">
        <el-option label="全部" value="" />
        <el-option label="待审核" value="pending" />
        <el-option label="加急中" value="active" />
        <el-option label="已拒绝" value="rejected" />
        <el-option label="已过期" value="expired" />
      </el-select>
    </div>

    <el-card>
      <el-table :data="list" v-loading="loading" stripe style="width:100%">
        <el-table-column label="帖子" min-width="200">
          <template #default="{ row }">
            <div>
              <div style="font-weight:500">{{ row.post?.title || row.title || '帖子' }}</div>
              <div style="font-size:12px;color:#999;margin-top:4px">
                发布者: {{ row.post?.user?.nickname || row.user?.nickname || '未知' }}
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="申请时长" width="100">
          <template #default="{ row }">{{ getDurationLabel(row.urgentPointsCost) }}小时</template>
        </el-table-column>
        <el-table-column label="消耗积分" width="90">
          <template #default="{ row }">{{ row.urgentPointsCost || '-' }}</template>
        </el-table-column>
        <el-table-column label="剩余时间" width="100">
          <template #default="{ row }">
            <span v-if="row.status === 'active' && row.remainingMinutes">
              {{ Math.floor(row.remainingMinutes / 60) }}h {{ row.remainingMinutes % 60 }}m
            </span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.urgentStatus)" size="small">{{ statusLabel(row.urgentStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="申请时间" width="150">
          <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.urgentStatus === 'pending'" type="success" size="small" @click="handleApprove(row)">
              通过
            </el-button>
            <el-button v-if="row.urgentStatus === 'pending'" type="danger" size="small" @click="handleReject(row)">
              拒绝
            </el-button>
            <span v-if="row.urgentStatus === 'rejected' && row.urgentRejectReason" style="font-size:12px;color:#999">
              原因: {{ row.urgentRejectReason }}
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
import { getUrgentReviewList, approveUrgent, rejectUrgent } from '../../api/operator'

const list = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const statusFilter = ref('')

const statusTag = (s) => ({ pending: 'warning', active: 'success', rejected: 'danger', expired: 'info' }[s] || 'info')
const statusLabel = (s) => ({ pending: '待审核', active: '加急中', rejected: '已拒绝', expired: '已过期' }[s] || s)

const loadList = async () => {
  loading.value = true
  try {
    const params = { page: page.value, pageSize: pageSize.value }
    if (statusFilter.value) params.status = statusFilter.value
    const res = await getUrgentReviewList(params)
    list.value = res.data?.list || res.list || []
    total.value = res.data?.total || res.total || 0
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

const handleApprove = async (row) => {
  try {
    const postId = row.postId || row.id
    await ElMessageBox.confirm('确认通过该帖子的加急申请？通过后将扣减发布者的积分。', '确认通过', { type: 'warning' })
    await approveUrgent(postId)
    ElMessage.success('已审核通过')
    loadList()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e.message || '操作失败')
  }
}

const handleReject = async (row) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入拒绝原因', '拒绝加急申请', {
      confirmButtonText: '确认拒绝', cancelButtonText: '取消', inputPattern: /.+/, inputErrorMessage: '拒绝原因不能为空'
    })
    const postId = row.postId || row.id
    await rejectUrgent(postId, value || '')
    ElMessage.success('已拒绝')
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

const getDurationLabel = (cost) => {
  const map = { 50: '6小时', 80: '12小时', 120: '24小时', 200: '48小时' }
  return map[cost] || (cost ? cost + '积分' : '-')
}
const getRemainingTime = (expiresAt) => {
  if (!expiresAt) return '-'
  const remaining = new Date(expiresAt).getTime() - Date.now()
  if (remaining <= 0) return '已过期'
  const hours = Math.floor(remaining / 3600000)
  const minutes = Math.floor((remaining % 3600000) / 60000)
  return hours + 'h ' + minutes + 'm'
}

onMounted(loadList)
</script>
