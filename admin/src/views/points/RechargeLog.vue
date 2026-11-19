<template>
  <div class="recharge-log-page">
    <el-card>
      <template #header>
        <div class="card-header">
          <span class="card-title">充值记录</span>
          <el-button type="primary" link @click="router.push('/recharge')">
            <el-icon><Plus /></el-icon> 新增充值
          </el-button>
        </div>
      </template>

      <div class="table-toolbar">
        <el-input v-model="searchUserId" placeholder="用户ID筛选" clearable style="width:240px" @change="onSearch" />
        <el-button @click="loadList">搜索</el-button>
      </div>

      <el-table :data="list" v-loading="loading" stripe style="width:100%;margin-top:12px">
        <el-table-column label="时间" width="170">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作员" width="120">
          <template #default="{ row }">
            {{ row.admin?.username || '-' }}
          </template>
        </el-table-column>
        <el-table-column label="用户ID" width="200">
          <template #default="{ row }">
            <el-tooltip :content="row.targetUserId" placement="top">
              <span>{{ row.targetUserId?.substring(0, 16) }}...</span>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="充值积分" width="100">
          <template #default="{ row }">
            <span style="color:#07c160;font-weight:500">+{{ row.amount }}</span>
          </template>
        </el-table-column>
        <el-table-column label="收款金额" width="100">
          <template #default="{ row }">
            {{ row.paymentAmount ? '¥' + row.paymentAmount : '-' }}
          </template>
        </el-table-column>
        <el-table-column label="支付方式" width="100">
          <template #default="{ row }">
            <el-tag size="small">{{ payMethodText(row.paymentMethod) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="流水号" width="150">
          <template #default="{ row }">
            {{ row.paymentRef || '-' }}
          </template>
        </el-table-column>
        <el-table-column label="充值前" width="80">
          <template #default="{ row }">
            {{ row.beforeBalance ?? '-' }}
          </template>
        </el-table-column>
        <el-table-column label="充值后" width="80">
          <template #default="{ row }">
            {{ row.afterBalance ?? '-' }}
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="150">
          <template #default="{ row }">
            {{ row.reason || '-' }}
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrap" v-if="total > pageSize">
        <el-pagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="total"
          layout="total, prev, pager, next"
          @current-change="loadList"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getRechargeLogs } from '../../api/admin'

const router = useRouter()
const list = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const searchUserId = ref('')

function payMethodText(m) {
  const map = { wechat: '微信', alipay: '支付宝', bank: '银行', other: '其他' }
  return map[m] || m || '-'
}

function formatTime(t) {
  if (!t) return '-'
  return new Date(t).toLocaleString('zh-CN')
}

async function loadList() {
  loading.value = true
  try {
    const params = { page: page.value, pageSize: pageSize.value }
    if (searchUserId.value) params.userId = searchUserId.value
    const res = await getRechargeLogs(params)
    const data = res.data || {}
    list.value = Array.isArray(data) ? data : (data.list || [])
    total.value = 0
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

function onSearch() {
  page.value = 1
  loadList()
}

onMounted(loadList)
</script>

<style scoped>
.card-header { display:flex; justify-content:space-between; align-items:center; }
.card-title { font-size:16px; font-weight:500; }
.table-toolbar { display:flex; gap:12px; align-items:center; }
.pagination-wrap { margin-top:16px; display:flex; justify-content:flex-end; }
</style>
