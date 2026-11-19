<template>
  <div class="redeem-page">
    <el-card>
      <template #header>
        <span>核销代金券</span>
      </template>

      <el-form :inline="true">
        <el-form-item label="兑换码">
          <el-input
            v-model="redeemCode"
            placeholder="请输入8位兑换码"
            maxlength="8"
            style="width: 200px"
            @input="onCodeInput"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="onQuery" :loading="querying" :disabled="!isCodeValid">
            查询
          </el-button>
        </el-form-item>
      </el-form>

      <div v-if="voucherInfo" class="voucher-result">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="兑换码">{{ voucherInfo.redeemCode }}</el-descriptions-item>
          <el-descriptions-item label="面值">{{ voucherInfo.faceValue }} 积分</el-descriptions-item>
          <el-descriptions-item label="持有人">{{ voucherInfo.user?.nickname || '未知' }}</el-descriptions-item>
          <el-descriptions-item label="批次">{{ voucherInfo.batch?.name || '-' }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="codeStatusType(voucherInfo.status)" size="small">{{ codeStatusText(voucherInfo.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="有效期至">{{ voucherInfo.validUntil ? new Date(voucherInfo.validUntil).toLocaleDateString('zh-CN') : '-' }}</el-descriptions-item>
        </el-descriptions>

        <div v-if="voucherInfo.status === 'unused'" class="redeem-action">
          <el-button type="danger" @click="onRedeem" :loading="redeeming">确认核销</el-button>
        </div>
      </div>
    </el-card>

    <el-card style="margin-top: 16px;">
      <template #header>
        <span>核销历史</span>
      </template>
      <el-table :data="history" stripe>
        <el-table-column prop="redeemCode" label="兑换码" width="120" />
        <el-table-column prop="faceValue" label="面值" width="100" />
        <el-table-column label="持有人" width="120">
          <template #default="{ row }">{{ row.user?.nickname || '-' }}</template>
        </el-table-column>
        <el-table-column label="核销时间">
          <template #default="{ row }">{{ row.redeemedAt ? new Date(row.redeemedAt).toLocaleString('zh-CN') : '-' }}</template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { queryVoucherByCode, redeemVoucher, getRedeemHistory } from '../api/merchant'

const redeemCode = ref('')
const querying = ref(false)
const voucherInfo = ref(null)
const redeeming = ref(false)

const history = ref([])

const isCodeValid = computed(() => /^[A-HJ-NP-Z2-9]{8}$/i.test(redeemCode.value.trim()))

function onCodeInput(val) {
  redeemCode.value = val.toUpperCase()
}

function codeStatusType(status) {
  const map = { unused: 'success', used: 'info', expired: 'danger' }
  return map[status] || 'info'
}

function codeStatusText(status) {
  const map = { unused: '可核销', used: '已核销', expired: '已过期' }
  return map[status] || status
}

async function onQuery() {
  if (!isCodeValid.value) {
    ElMessage.warning('请输入8位大写字母和数字兑换码')
    return
  }
  querying.value = true
  voucherInfo.value = null
  try {
    const res = await queryVoucherByCode(redeemCode.value.trim().toUpperCase())
    voucherInfo.value = res.data
  } catch (e) {
    ElMessage.error(e.message || '查询失败')
  } finally {
    querying.value = false
  }
}

async function onRedeem() {
  if (!voucherInfo.value) return
  try {
    await ElMessageBox.confirm(
      `确认核销兑换码 ${voucherInfo.value.redeemCode}？面值 ${voucherInfo.value.faceValue} 积分。此操作不可撤销。`,
      '确认核销',
      { confirmButtonText: '确认核销', cancelButtonText: '取消', type: 'warning' }
    )
  } catch { return }

  redeeming.value = true
  try {
    await redeemVoucher({ redeemCode: voucherInfo.value.redeemCode })
    ElMessage.success('核销成功')
    voucherInfo.value.status = 'used'
    loadHistory()
  } catch (e) {
    ElMessage.error(e.message || '核销失败')
  } finally {
    redeeming.value = false
  }
}

async function loadHistory() {
  try {
    const res = await getRedeemHistory({ page: 1, pageSize: 20 })
    history.value = res.data?.list || res.data || []
  } catch (e) {
    // 静默
  }
}

onMounted(() => loadHistory())
</script>

<style scoped>
.voucher-result { margin-top: 16px; }
.redeem-action { margin-top: 16px; text-align: center; }
</style>
