<template>
  <div class="recharge-page">
    <el-card>
      <template #header>
        <div class="card-header">
          <span class="card-title">积分充值</span>
          <el-button type="info" link @click="router.push('/recharge-logs')">
            <el-icon><Clock /></el-icon> 充值记录
          </el-button>
        </div>
      </template>

      <el-form :model="form" :rules="rules" ref="formRef" label-width="120px" style="max-width:600px">
        <el-form-item label="充值用户" prop="userId">
          <el-select
            v-model="form.userId"
            filterable
            remote
            :remote-method="searchUsers"
            :loading="searching"
            placeholder="输入用户昵称搜索"
            style="width:100%"
          >
            <el-option
              v-for="u in userOptions"
              :key="u.id"
              :label="u.nickname + ' (' + u.role + ')'"
              :value="u.id"
            >
              <span>{{ u.nickname }}</span>
              <el-tag size="small" style="margin-left:8px">{{ u.role === 'merchant' ? '商家' : '用户' }}</el-tag>
              <span style="color:#999;margin-left:8px">积分: {{ u.totalPoints }}</span>
            </el-option>
          </el-select>
        </el-form-item>

        <el-form-item label="充值积分" prop="points">
          <el-input-number v-model="form.points" :min="1" :max="999999" :step="100" style="width:200px" />
          <span class="form-tip">1元 = 10积分（汇率可调）</span>
        </el-form-item>

        <el-form-item label="收款金额">
          <el-input v-model="paymentDisplay" disabled style="width:200px">
            <template #append>元</template>
          </el-input>
          <span class="form-tip">自动计算：{{ form.points }} / 10</span>
        </el-form-item>

        <el-form-item label="收款金额" prop="paymentAmount">
          <el-input-number v-model="form.paymentAmount" :min="0" :precision="2" :step="10" style="width:200px" />
          <span class="form-tip">实际到账金额（元）</span>
        </el-form-item>

        <el-form-item label="支付方式" prop="paymentMethod">
          <el-radio-group v-model="form.paymentMethod">
            <el-radio value="wechat">微信</el-radio>
            <el-radio value="alipay">支付宝</el-radio>
            <el-radio value="bank">银行转账</el-radio>
            <el-radio value="other">其他</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="流水号" prop="paymentRef">
          <el-input v-model="form.paymentRef" placeholder="转账单号/截图标识（选填）" />
        </el-form-item>

        <el-form-item label="备注" prop="remark">
          <el-input v-model="form.remark" type="textarea" :rows="3" placeholder="充值备注" maxlength="200" show-word-limit />
        </el-form-item>

        <el-form-item>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">
            确认充值
          </el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getUsers, rechargeUserPoints } from '../../api/admin'

const router = useRouter()
const formRef = ref(null)
const submitting = ref(false)
const searching = ref(false)
const userOptions = ref([])

const form = reactive({
  userId: '',
  points: 100,
  paymentAmount: 10,
  paymentMethod: 'wechat',
  paymentRef: '',
  remark: ''
})

const paymentDisplay = computed(() => {
  return (form.points / 10).toFixed(2)
})

const rules = {
  userId: [{ required: true, message: '请选择充值用户', trigger: 'change' }],
  points: [{ required: true, message: '请输入充值积分', trigger: 'blur' }],
}

async function searchUsers(query) {
  if (!query || query.length < 1) return
  searching.value = true
  try {
    const res = await getUsers({ page: 1, pageSize: 20, keyword: query })
    const data = res.data || {}
    userOptions.value = Array.isArray(data) ? data : (data.list || [])
  } catch (e) {
    console.error(e)
  } finally {
    searching.value = false
  }
}

async function handleSubmit() {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    await rechargeUserPoints({
      userId: form.userId,
      points: form.points,
      paymentAmount: form.paymentAmount,
      paymentMethod: form.paymentMethod,
      paymentRef: form.paymentRef,
      remark: form.remark
    })
    ElMessage.success('充值成功！')
    handleReset()
  } catch (e) {
    ElMessage.error(e.response?.data?.message || e.message || '充值失败')
  } finally {
    submitting.value = false
  }
}

function handleReset() {
  formRef.value?.resetFields()
  form.points = 100
  form.paymentAmount = 10
  form.paymentMethod = 'wechat'
  form.paymentRef = ''
  form.remark = ''
  userOptions.value = []
}
</script>

<style scoped>
.card-header { display:flex; justify-content:space-between; align-items:center; }
.card-title { font-size:16px; font-weight:500; }
.form-tip { color:#999; font-size:12px; margin-left:12px; }
</style>
