<template>
  <van-action-sheet v-model:show="visible" title="申请加急" @closed="onClosed">
    <div class="urgent-apply">
      <div class="urgent-desc">
        加急帖子将在列表顶部高亮展示，更快获得响应。
      </div>

      <van-radio-group v-model="selectedDuration" class="duration-options">
        <van-cell
          v-for="opt in durationOptions"
          :key="opt.value"
          :title="opt.label"
          clickable
          @click="selectedDuration = opt.value"
        >
          <template #right-icon>
            <van-radio :name="opt.value" />
          </template>
          <template #label>
            <div class="duration-detail">
              <span class="cost">消耗 {{ opt.cost }} 积分</span>
              <span class="original" v-if="opt.original">原价 {{ opt.original }} 积分</span>
            </div>
          </template>
        </van-cell>
      </van-radio-group>

      <div class="urgent-actions">
        <van-button
          block
          type="primary"
          :disabled="!selectedDuration"
          :loading="submitting"
          @click="handleSubmit"
        >
          确认申请（消耗 {{ currentCost }} 积分）
        </van-button>
      </div>
    </div>
  </van-action-sheet>
</template>

<script setup>
import { ref, computed } from 'vue'
import { showSuccessToast, showFailToast, showToast } from 'vant'
import { applyUrgent } from '@/api/urgent'

const props = defineProps({
  postId: { type: String, required: true }
})

const emit = defineEmits(['success', 'closed'])

const visible = ref(false)
const submitting = ref(false)
const selectedDuration = ref(null)

// 加急时长选项
const durationOptions = [
  { label: '6小时', value: 6, cost: 50 },
  { label: '12小时', value: 12, cost: 80 },
  { label: '24小时', value: 24, cost: 120 },
  { label: '48小时', value: 48, cost: 200, original: 240 },
]

const currentCost = computed(() => {
  const opt = durationOptions.find(o => o.value === selectedDuration.value)
  return opt ? opt.cost : 0
})

const open = () => {
  selectedDuration.value = null
  visible.value = true
}

const handleSubmit = async () => {
  if (!selectedDuration.value) {
    showToast('请选择加急时长')
    return
  }
  submitting.value = true
  try {
    const res = await applyUrgent(props.postId, selectedDuration.value)
    showSuccessToast('加急申请已提交，等待审核')
    visible.value = false
    emit('success', res)
  } catch (e) {
    showFailToast(e.message || '申请失败')
  } finally {
    submitting.value = false
  }
}

const onClosed = () => {
  emit('closed')
}

defineExpose({ open })
</script>

<style scoped>
.urgent-apply { padding: 16px; }
.urgent-desc { font-size: 14px; color: #666; margin-bottom: 16px; line-height: 1.5; }
.duration-options { margin-bottom: 20px; }
.duration-options :deep(.van-cell) { align-items: center; }
.duration-detail { display: flex; align-items: center; gap: 8px; }
.cost { color: #ff6b6b; font-weight: 500; font-size: 14px; }
.original { color: #999; font-size: 12px; text-decoration: line-through; }
.urgent-actions { padding: 0 0 20px; }
</style>
