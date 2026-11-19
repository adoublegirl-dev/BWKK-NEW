<template>
  <div class="operator-logs">
    <h2 style="margin-bottom: 20px">运维操作日志</h2>

    <el-card shadow="hover">
      <!-- 搜索栏 -->
      <el-form :inline="true" :model="query" class="search-form">
        <el-form-item label="操作类型">
          <el-select v-model="query.action" placeholder="全部" clearable style="width: 150px">
            <el-option label="全部" value="" />
            <el-option v-for="act in actionOptions" :key="act.value" :label="act.label" :value="act.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="目标类型">
          <el-select v-model="query.targetType" placeholder="全部" clearable style="width: 150px">
            <el-option label="全部" value="" />
            <el-option label="轮播广告" value="rotation_ad" />
            <el-option label="帖子" value="post" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>

      <!-- 表格 -->
      <el-table :data="list" stripe size="small" v-loading="loading" style="width: 100%">
        <el-table-column prop="createdAt" label="时间" width="170">
          <template #default="{ row }">{{ formatDate(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column prop="operator" label="操作人" width="130">
          <template #default="{ row }">
            {{ row.operator?.username || row.operator?.nickname || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="action" label="操作类型" width="120">
          <template #default="{ row }">
            <el-tag :type="actionType(row.action)" size="small">{{ actionLabel(row.action) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="targetType" label="目标类型" width="100">
          <template #default="{ row }">{{ targetLabel(row.targetType) }}</template>
        </el-table-column>
        <el-table-column prop="targetId" label="目标ID" width="200" show-overflow-tooltip />
        <el-table-column prop="detail" label="详情" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">{{ formatDetail(row.detail) }}</template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.pageSize"
        :total="total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        style="margin-top: 16px; justify-content: flex-end"
        @size-change="fetchList"
        @current-change="fetchList"
      />
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { getLogs } from '../../api/operator'
import dayjs from 'dayjs'

const list = ref([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, pageSize: 20, action: '', targetType: '' })

const actionOptions = [
  { value: 'login', label: '登录' },
  { value: 'approve_rotation', label: '审核通过-轮播' },
  { value: 'reject_rotation', label: '审核拒绝-轮播' },
  { value: 'approve_urgent', label: '审核通过-加急' },
  { value: 'reject_urgent', label: '审核拒绝-加急' },
  { value: 'force_offline', label: '强制下线' },
]

const actionLabelMap = Object.fromEntries(actionOptions.map(a => [a.value, a.label]))
const actionTypeMap = {
  login: 'info',
  approve_rotation: 'success',
  reject_rotation: 'danger',
  approve_urgent: 'success',
  reject_urgent: 'danger',
  force_offline: 'warning',
}

const targetLabelMap = { rotation_ad: '轮播广告', post: '帖子' }

function actionLabel(a) { return actionLabelMap[a] || a }
function actionType(a) { return actionTypeMap[a] || 'info' }
function targetLabel(t) { return targetLabelMap[t] || t || '-' }
function formatDate(d) { return d ? dayjs(d).format('YYYY-MM-DD HH:mm:ss') : '-' }
function formatDetail(d) {
  if (!d) return '-'
  try { return JSON.stringify(JSON.parse(d), null, 2) } catch { return d }
}

async function fetchList() {
  loading.value = true
  try {
    const res = await getLogs({
      page: query.page, pageSize: query.pageSize,
      action: query.action || undefined,
      targetType: query.targetType || undefined,
    })
    list.value = res.data || []
    total.value = res.pagination?.total || 0
  } finally { loading.value = false }
}

function handleSearch() { query.page = 1; fetchList() }
function resetQuery() { query.action = ''; query.targetType = ''; query.page = 1; fetchList() }

onMounted(fetchList)
</script>

<style scoped>
.search-form {
  margin-bottom: 16px;
}
</style>
