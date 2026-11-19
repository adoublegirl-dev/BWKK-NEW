<template>
  <div class="post-create-page">
    <van-nav-bar
      title="发布任务"
      left-arrow
      @click-left="onClickLeft"
    />
    
    <van-form @submit="onSubmit" class="post-form">
      <van-cell-group inset>
        <van-field
          v-model="form.title"
          name="title"
          label="标题"
          placeholder="输入任务标题（选填）"
          maxlength="50"
          show-word-limit
        />
        
        <van-field
          v-model="form.description"
          name="description"
          label="任务描述"
          placeholder="请详细描述需要帮忙查看的内容..."
          rows="4"
          autosize
          type="textarea"
          maxlength="500"
          show-word-limit
          :rules="[{ required: true, message: '请填写任务描述' }]"
        />
      </van-cell-group>
      
      <van-cell-group inset class="mt-12">
        <LocationPicker
          v-model="form.location"
          label="位置"
          placeholder="选择位置"
        />
      </van-cell-group>
      
      <van-cell-group inset class="mt-12">
        <van-field
          v-model="form.rewardAmount"
          name="rewardAmount"
          label="悬赏积分"
          placeholder="输入悬赏积分"
          type="digit"
          :rules="[
            { required: true, message: '请输入悬赏积分' },
            { validator: validateReward, message: '积分不足' },
            { validator: validateRewardAmount, message: '积分奖励至少1积分' }
          ]"
        >
          <template #right-icon>
            <span class="points-hint">
              可用: {{ authStore.availablePoints }}
            </span>
          </template>
        </van-field>
        
        <!-- 补偿设置：只在积分模式且非代金券时显示 -->
        <template v-if="showCompensateFields">
          <van-field
            v-model="form.compensateRate"
            name="compensateRate"
            label="补偿比例"
            placeholder="0-100"
            type="digit"
            :rules="[
              { validator: validateRate, message: '补偿比例须在0-100之间' }
            ]"
          >
            <template #right-icon>
              <span>%</span>
            </template>
          </van-field>
          
          <van-field
            v-if="effectiveCompensateRate > 0"
            v-model="form.maxCompensateCount"
            name="maxCompensateCount"
            label="最大补偿人数"
            placeholder="按接单先后补偿前N名未选中者"
            type="digit"
            :rules="[
              { validator: validateMaxCompensate, message: '请输入大于0的补偿人数' }
            ]"
          >
            <template #extra>
              <span class="rate-hint">人</span>
            </template>
          </van-field>
          
          <!-- 冻结预览 -->
          <van-cell v-if="freezePreview > 0" title="将冻结积分" :value="freezePreview" class="freeze-preview" />
          <van-cell v-if="compensatePreview > 0" title="其中补偿预算" :value="compensatePreview" class="freeze-preview" />
        </template>
        
        <van-field
          v-model="deadlineText"
          name="deadline"
          label="截止时间"
          placeholder="请选择截止时间"
          readonly
          is-link
          @click="showDeadlinePicker = true"
          :rules="[{ required: true, message: '请选择截止时间' }]"
        />
      </van-cell-group>
      
      <!-- 商家专属选项 -->
      <van-cell-group v-if="isMerchant" inset class="mt-12">
        <van-cell title="帖子类型" value="商家任务" />
        <van-field
          v-model="selectionModeText"
          label="选中方式"
          placeholder="请选择"
          readonly
          is-link
          @click="showSelectionModePicker = true"
        />
        <van-field
          v-model="form.selectionCount"
          label="选中数量"
          placeholder="1"
          type="digit"
        />
        <van-field
          v-model="rewardTypeText"
          label="奖励类型"
          placeholder="请选择"
          readonly
          is-link
          @click="showRewardTypePicker = true"
        />
        <!-- 代金券批次选择（仅奖励类型为代金券时显示） -->
        <van-field
          v-if="form.rewardType === 'voucher'"
          v-model="voucherBatchText"
          label="代金券批次"
          placeholder="请选择代金券批次"
          readonly
          is-link
          @click="loadAndShowVoucherBatches"
          :rules="[{ required: true, message: '请选择代金券批次' }]"
        />
        <van-popup v-model:show="showVoucherBatchPicker" position="bottom" round>
          <van-picker
            :columns="voucherBatchColumns"
            @confirm="onVoucherBatchConfirm"
            @cancel="showVoucherBatchPicker = false"
            show-toolbar
            title="选择代金券批次"
          />
        </van-popup>
      </van-cell-group>
      
      <div class="submit-btn">
        <van-button round block type="primary" native-type="submit" :loading="submitting">
          发布任务
        </van-button>
      </div>
    </van-form>
    
    <!-- 截止时间选择器 -->
    <van-popup v-model:show="showDeadlinePicker" position="bottom" round>
      <van-picker
        :columns="deadlineColumns"
        @confirm="onDeadlineConfirm"
        @cancel="showDeadlinePicker = false"
        show-toolbar
        title="选择截止时间"
      />
    </van-popup>
    
    <!-- 商家：选中方式选择器 -->
    <van-popup v-model:show="showSelectionModePicker" position="bottom" round>
      <van-picker
        :columns="selectionModeColumns"
        @confirm="onSelectionModeConfirm"
        @cancel="showSelectionModePicker = false"
        show-toolbar
        title="选择选中方式"
      />
    </van-popup>
    
    <!-- 商家：奖励类型选择器 -->
    <van-popup v-model:show="showRewardTypePicker" position="bottom" round>
      <van-picker
        :columns="rewardTypeColumns"
        @confirm="onRewardTypeConfirm"
        @cancel="showRewardTypePicker = false"
        show-toolbar
        title="选择奖励类型"
      />
    </van-popup>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { showSuccessToast, showFailToast } from 'vant'
import { useAuthStore } from '@/stores/auth'
import { createPost, getVoucherBatches, getVoucherBatchesAvailableQuantities } from '@/api/post'
import LocationPicker from '@/components/LocationPicker.vue'

const authStore = useAuthStore()
const isMerchant = computed(() => authStore.userInfo?.role === 'merchant')

const voucherBatchColumns = computed(() => 
  voucherBatches.value.map(b => ({
    text: b.displayLabel || b.name,
    value: b.id
  }))
)

const form = ref({
  title: '',
  description: '',
  location: null,
  rewardAmount: '',
  compensateRate: '',
  maxCompensateCount: '',
  deadline: null,
  selectionMode: '',
  selectionCount: 1,
  rewardType: 'points',
  voucherBatchId: null,
})

const submitting = ref(false)
const showDeadlinePicker = ref(false)
const deadlineText = ref('')

// 商家专属字段
const showSelectionModePicker = ref(false)
const showRewardTypePicker = ref(false)

// 代金券相关
const voucherBatches = ref([])
const showVoucherBatchPicker = ref(false)
const voucherBatchText = ref('')
const voucherBatchAvailableQty = ref(0)
const selectionModeText = ref('手动')
const rewardTypeText = ref('积分')

const selectionModeColumns = [
  { text: '手动', value: 'manual' },
  { text: '随机', value: 'random' },
  { text: '前N名', value: 'first_n' },
]

const rewardTypeColumns = [
  { text: '积分', value: 'points' },
  { text: '代金券', value: 'voucher' },
]

// 截止时间选项
const deadlineColumns = [
  { text: '1小时后', value: 1 },
  { text: '2小时后', value: 2 },
  { text: '4小时后', value: 4 },
  { text: '8小时后', value: 8 },
  { text: '12小时后', value: 12 },
  { text: '24小时后', value: 24 },
  { text: '48小时后', value: 48 },
  { text: '3天后', value: 72 },
  { text: '7天后', value: 168 }
]

// ========== 计算属性 ==========

// 是否显示补偿字段：积分模式且非代金券
const showCompensateFields = computed(() => {
  return form.value.rewardType !== 'voucher'
})

// 有效补偿比例
const effectiveCompensateRate = computed(() => {
  return parseInt(form.value.compensateRate) || 0
})

// 有效悬赏积分
const effectiveRewardAmount = computed(() => {
  return parseInt(form.value.rewardAmount) || 0
})

// 补偿每人积分（向上取整）
const compensatePerPerson = computed(() => {
  if (effectiveCompensateRate.value <= 0 || effectiveRewardAmount.value <= 0) return 0
  return Math.ceil(effectiveRewardAmount.value * effectiveCompensateRate.value / 100)
})

// 有效最大补偿人数
const effectiveMaxCompensateCount = computed(() => {
  return parseInt(form.value.maxCompensateCount) || 0
})

// 冻结预览
const freezePreview = computed(() => {
  if (!showCompensateFields.value) return effectiveRewardAmount.value
  const compensate = compensatePerPerson.value * effectiveMaxCompensateCount.value
  return effectiveRewardAmount.value + compensate
})

// 补偿预算预览
const compensatePreview = computed(() => {
  if (!showCompensateFields.value) return 0
  return compensatePerPerson.value * effectiveMaxCompensateCount.value
})

// ========== 验证函数 ==========

// 验证悬赏积分
const validateReward = (val) => {
  const rewardType = form.value.rewardType || 'points'
  const points = parseInt(val)
  if (rewardType === 'voucher') {
    return !isNaN(points) && points >= 0 && points <= authStore.availablePoints
  }
  // 积分模式：需要冻结的积分不能超过可用积分
  const totalFreeze = freezePreview.value || points
  return points > 0 && totalFreeze <= authStore.availablePoints
}

// 验证补偿比例
const validateRate = (val) => {
  const rate = parseInt(val) || 0
  return rate >= 0 && rate <= 100
}

// 验证最大补偿人数
const validateMaxCompensate = (val) => {
  const count = parseInt(val) || 0
  return count > 0
}

// 验证积分奖励至少1积分
const validateRewardAmount = (val) => {
  const rewardType = form.value.rewardType || 'points'
  if (rewardType === 'points') {
    return parseInt(val) >= 1
  }
  return true
}

// ========== 事件处理 ==========

// 选择截止时间
const onDeadlineConfirm = ({ selectedOptions }) => {
  const hours = selectedOptions[0].value
  const deadline = new Date()
  deadline.setHours(deadline.getHours() + hours)
  
  form.value.deadline = deadline.toISOString()
  deadlineText.value = selectedOptions[0].text
  showDeadlinePicker.value = false
}

// 商家：选择选中方式
const onSelectionModeConfirm = ({ selectedOptions }) => {
  form.value.selectionMode = selectedOptions[0].value
  selectionModeText.value = selectedOptions[0].text
  showSelectionModePicker.value = false
}

// 商家：选择奖励类型
const onRewardTypeConfirm = ({ selectedOptions }) => {
  form.value.rewardType = selectedOptions[0].value
  rewardTypeText.value = selectedOptions[0].text
  showRewardTypePicker.value = false
  
  // 切换到代金券时，清零补偿设置并加载批次
  if (form.value.rewardType === 'voucher') {
    form.value.compensateRate = ''
    form.value.maxCompensateCount = ''
    form.value.voucherBatchId = null
    voucherBatchText.value = ''
    loadVoucherBatches()
  } else {
    form.value.voucherBatchId = null
    voucherBatchText.value = ''
  }
}

// ========== 代金券相关 ==========

async function loadVoucherBatches() {
  try {
    const res = await getVoucherBatches({ pageSize: 100 })
    const rawBatches = Array.isArray(res) ? res : (res.data || res.list || [])
    const batches = rawBatches.filter(b => b.status === 'active')
    console.log('[POST-CREATE] 加载的代金券批次:', batches.length, '个')
    try {
      const availRes = await getVoucherBatchesAvailableQuantities()
      const availList = Array.isArray(availRes) ? availRes : (availRes.data || [])
      const availMap = {}
      for (const item of availList) {
        const batchId = item.id || item.batchId
        const qty = item.availableQuantity !== undefined ? item.availableQuantity : (item.availableQty || 0)
        availMap[batchId] = qty
      }
      voucherBatches.value = batches.map(b => ({
        ...b,
        availableQty: availMap[b.id] !== undefined ? availMap[b.id] : (b.totalQuantity - (b.distributedQty || 0)),
        displayLabel: b.name + ' (可用:' + (availMap[b.id] !== undefined ? availMap[b.id] : (b.totalQuantity - (b.distributedQty || 0))) + '/' + b.totalQuantity + ')'
      })).filter(b => b.availableQty > 0)
      console.log('[POST-CREATE] 筛选后有可用库存的批次:', voucherBatches.value.length, '个')
    } catch (e2) {
      console.error('获取可用数量失败', e2)
      voucherBatches.value = batches.filter(b => (b.totalQuantity - (b.distributedQty || 0)) > 0)
    }
  } catch (e) {
    console.error('加载代金券批次失败', e)
  }
}

async function loadAndShowVoucherBatches() {
  await loadVoucherBatches()
  showVoucherBatchPicker.value = true
}

const onVoucherBatchConfirm = ({ selectedOptions }) => {
  const selected = selectedOptions[0]
  form.value.voucherBatchId = selected.value
  voucherBatchText.value = selected.text
  const batch = voucherBatches.value.find(b => b.id === selected.value)
  if (batch) {
    voucherBatchAvailableQty.value = batch.availableQty || 0
  }
  showVoucherBatchPicker.value = false
}

// ========== 提交表单 ==========

const onSubmit = async () => {
  submitting.value = true
  
  try {
    console.log('[POST-CREATE] 开始提交任务...')
    
    const data = {
      title: form.value.title || '帮我看看',
      description: form.value.description,
      locationName: form.value.location?.name,
      address: form.value.location?.address,
      latitude: form.value.location?.latitude,
      longitude: form.value.location?.longitude,
      rewardAmount: parseInt(form.value.rewardAmount),
      compensateRate: parseInt(form.value.compensateRate) || 0,
      maxCompensateCount: parseInt(form.value.maxCompensateCount) || 0,
      compensateMode: 'first_n',
      deadline: form.value.deadline
    }
    
    // 商家附加字段
    if (isMerchant.value) {
      data.postType = 'merchant'
      data.selectionMode = form.value.selectionMode || 'manual'
      data.selectionCount = parseInt(form.value.selectionCount) || 1
      data.rewardType = form.value.rewardType || 'points'
      if (form.value.rewardType === 'voucher' && form.value.voucherBatchId) {
        data.voucherBatchId = form.value.voucherBatchId
        // 代金券模式清零补偿
        data.compensateRate = 0
        data.maxCompensateCount = 0
      }
    }
    
    const result = await createPost(data)
    console.log('[POST-CREATE] API调用成功:', result)
    submitting.value = false
    showSuccessToast('发布成功')
    console.log('[POST-CREATE] 准备跳转首页...')
    window.location.replace('/')
  } catch (error) {
    console.error('[POST-CREATE] 提交失败:', error)
    submitting.value = false
    showFailToast(error.message || '发布失败')
  }
}

const onClickLeft = () => {
  window.history.back()
}
</script>

<style scoped>
.post-create-page {
  min-height: 100vh;
  background: #f5f5f5;
}

.post-form {
  padding: 16px 0;
}

.mt-12 {
  margin-top: 12px;
}

.points-hint {
  font-size: 12px;
  color: #999;
}

.rate-hint {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}

.freeze-preview {
  color: #ff976a;
  font-weight: 500;
}

.freeze-preview :deep(.van-cell__value) {
  color: #ff976a;
  font-weight: 500;
}

.submit-btn {
  padding: 24px 16px;
}
.compensate-hint {
  padding: 8px 16px;
  font-size: 12px;
  color: #999;
  line-height: 1.5;
  background: #f7f8fa;
  border-radius: 4px;
  margin: 0 16px 8px;
}
</style>
