<template>
  <div class="rotation-form-page">
    <div class="page-header">
      <el-button text @click="router.back()">
        <el-icon><ArrowLeft /></el-icon> 返回
      </el-button>
      <h3>{{ isView ? '查看轮播广告' : (isEdit ? '编辑轮播广告' : '创庺轮播广告') }}</h3>
    </div>

    <el-card style="max-width:700px;margin:0 auto">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="120px" label-position="top" :disabled="isView">
        <!-- 广告标题 -->
        <el-form-item label="广告标题" prop="title" required>
          <el-input v-model="form.title" placeholder="轮播广告标题" maxlength="50" show-word-limit />
        </el-form-item>

        <!-- 广告描述 -->
        <el-form-item label="广告描述" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="轮播广告描述（选填）" maxlength="200" show-word-limit />
        </el-form-item>

        <!-- 广告图片 -->
        <el-form-item label="广告图片" prop="imageUrl" required>
          <el-upload
            class="image-uploader"
            :action="uploadAction"
            :headers="uploadHeaders"
            :show-file-list="false"
            :on-success="onUploadSuccess"
            :on-error="onUploadError"
            :before-upload="beforeUpload"
            accept="image/jpeg,image/png,image/gif,image/webp"
            name="image"
          >
            <el-image v-if="form.imageUrl" :src="form.imageUrl" style="width:300px;height:150px;border-radius:8px" fit="cover" />
            <div v-else class="upload-placeholder">
              <el-icon :size="40"><Plus /></el-icon>
              <span>点击上传广告图 (16:9 推荐)</span>
            </div>
          </el-upload>
        </el-form-item>

        <!-- 展示时间范围 -->
        <el-form-item label="展示时间" prop="dateRange" required>
          <el-date-picker
            v-model="form.dateRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            format="YYYY-MM-DD HH:mm"
            :disabled-date="disabledStartDate"
            style="width:100%"
            @change="onDateRangeChange"
          />
          <div class="form-tip">开始时间至少在当前时间 6 小时后，展示跨度至少 1 天（24 小时）</div>
        </el-form-item>

        <!-- 跳转类型 -->
        <el-form-item label="跳转方式" prop="linkType">
          <el-radio-group v-model="form.linkType">
            <el-radio value="none">无跳转</el-radio>
            <el-radio value="post">关联帖子</el-radio>
            <el-radio value="url">外部链接</el-radio>
          </el-radio-group>
        </el-form-item>

        <!-- 关联帖子 -->
        <el-form-item v-if="form.linkType === 'post'" label="关联帖子" prop="linkPostId">
          <el-select v-model="form.linkPostId" filterable remote
            :remote-method="searchPosts" :loading="searchingPosts" placeholder="搜索帖子标题" style="width:100%">
            <el-option v-for="p in postOptions" :key="p.id" :label="p.title" :value="p.id" />
          </el-select>
        </el-form-item>

        <!-- 外部链接 -->
        <el-form-item v-if="form.linkType === 'url'" label="外部链接" prop="linkUrl">
          <el-input v-model="form.linkUrl" placeholder="https://..." />
        </el-form-item>

        <!-- 积分计算明细 -->
        <el-form-item v-if="pointsResult.totalHours > 0">
          <el-alert :type="pointsResult.valid ? 'success' : 'warning'" :closable="false" show-icon>
            <template #title>
              <div style="line-height:1.8">
                <div>时间跨度：<strong>{{ formatDuration(pointsResult) }}</strong></div>
                <div v-if="pointsResult.valid">
                  积分计算：{{ pointsResult.fullDays }}天 × 100 +
                  {{ pointsResult.extraBlocks }}(6小时) × 25
                  <span v-if="pointsResult.remainderMinutes > 0">
                    + 不足6小时（{{ pointsResult.remainderMinutes }}分钟）不计
                  </span>
                  = <strong style="color:#e6a23c;font-size:18px">{{ pointsResult.points }}</strong> 积分
                  <span v-if="!isEdit">（创建时将预冻结，审核通过后扣减）</span>
                  <span v-else>（修改后重新计算积分）</span>
                </div>
                <div v-else style="color:#e6a23c">
                  ⚠️ 至少需要 1 天（24 小时）
                </div>
              </div>
            </template>
          </el-alert>
        </el-form-item>

        <el-form-item>
          <el-button type="primary" @click="handleSubmit" :loading="submitting" :disabled="!pointsResult.valid">
            {{ isEdit ? '保存修改' : '提交审核' }}
          </el-button>
          <el-button @click="router.back()">取消</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { createRotation, updateRotation, getRotationDetail } from '../api/rotation'
import { getMerchantPosts } from '../api/merchant'
import request from '../api/index'

const route = useRoute()
const router = useRouter()

const isView = computed(() => route.path.includes('/view/') || route.query.readonly === '1')
const isEdit = computed(() => !!route.params.id && !isView.value)
const formRef = ref(null)
const submitting = ref(false)
const searchingPosts = ref(false)
const postOptions = ref([])

const form = ref({
  title: '',
  description: '',
  imageUrl: '',
  dateRange: null,
  linkType: 'none',
  linkPostId: null,
  linkUrl: '',
})

// 积分计算结果
const pointsResult = reactive({
  totalHours: 0,
  fullDays: 0,
  extraBlocks: 0,
  remainderMinutes: 0,
  points: 0,
  valid: false,
})

/**
 * 根据选择的日期范围计算积分
 * 算法：总小时数 = (end - start) / 3600000
 * fullDays = floor(totalHours / 24) → 100分/天
 * extraBlocks = floor(remainderHours / 6) → 25分/块
 * remainderMinutes = 剩余不足6小时部分（不计入积分）
 */
function calculatePoints(start, end) {
  if (!start || !end) {
    pointsResult.totalHours = 0
    pointsResult.fullDays = 0
    pointsResult.extraBlocks = 0
    pointsResult.remainderMinutes = 0
    pointsResult.points = 0
    pointsResult.valid = false
    return
  }

  const totalMs = end.getTime() - start.getTime()
  if (totalMs <= 0) {
    pointsResult.valid = false
    return
  }

  const totalMinutes = Math.floor(totalMs / 60000)
  const totalHours = totalMinutes / 60
  const fullDays = Math.floor(totalHours / 24)
  const remainderHours = totalHours - fullDays * 24
  const extraBlocks = Math.floor(remainderHours / 6)
  const remainderMinutes = Math.round((remainderHours - extraBlocks * 6) * 60)
  const points = fullDays * 100 + extraBlocks * 25

  pointsResult.totalHours = totalHours
  pointsResult.fullDays = fullDays
  pointsResult.extraBlocks = extraBlocks
  pointsResult.remainderMinutes = remainderMinutes
  pointsResult.points = points
  pointsResult.valid = totalHours >= 24
}

/**
 * 将 Date 的秒和毫秒清零
 */
function clearSeconds(date) {
  const d = new Date(date)
  d.setSeconds(0, 0)
  return d
}

/**
 * 格式化时长
 */
function formatDuration(r) {
  const days = Math.floor(r.totalHours / 24)
  const hours = Math.round(r.totalHours % 24)
  let str = ''
  if (days > 0) str += days + '天'
  if (hours > 0) str += hours + '小时'
  return str || '不足1天'
}

/**
 * 日期范围变化时重新计算积分
 */
function onDateRangeChange(val) {
  if (!val || !Array.isArray(val) || val.length < 2) {
    form.value.dateRange = null
    calculatePoints(null, null)
    return
  }
  // 秒数归零（val 已经是 Date 对象）
  const start = clearSeconds(val[0])
  const end = clearSeconds(val[1])
  form.value.dateRange = [start, end]
  calculatePoints(start, end)
}

/**
 * 禁用开始时间：今天之前、或不足 6 小时后的时间
 */
function disabledStartDate(time) {
  if (!time) return false
  const now = new Date()
  const minStart = new Date(now.getTime() + 6 * 60 * 60 * 1000)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const timeDate = new Date(time.getFullYear(), time.getMonth(), time.getDate())

  // 过去的日期全部禁用
  if (timeDate.getTime() < today.getTime()) return true

  // 如果这个日期的 23:59:59 都还达不到 now+6h，则整个日期都不可用
  const endOfDay = new Date(timeDate.getTime() + 86400000 - 1)
  if (endOfDay.getTime() < minStart.getTime()) return true

  // 同一天：禁用当前时间+6小时之前的所有分钟
  if (timeDate.getTime() === today.getTime()) {
    return time.getTime() < minStart.getTime()
  }

  return false
}

/**
 * 检查开始时间是否至少是当前时间的 6 小时后
 */
function isStartTimeValid(startDate) {
  const now = new Date()
  const minStart = new Date(now.getTime() + 6 * 60 * 60 * 1000)
  return startDate && startDate.getTime() >= minStart.getTime()
}

const rules = {
  title: [{ required: true, message: '请输入广告标题', trigger: 'blur' }],
  imageUrl: [{ required: true, message: '请上传广告图片', trigger: 'change' }],
  dateRange: [{
    validator: (rule, value, callback) => {
      if (!value || !Array.isArray(value) || value.length < 2) {
        callback(new Error('请选择展示开始时间和结束时间'))
      } else if (!value[0] || !value[1]) {
        callback(new Error('请选择展示开始时间和结束时间'))
      } else if (!isStartTimeValid(value[0])) {
        callback(new Error('开始时间必须至少在当前时间 6 小时后，以预留审核时间'))
      } else if (!pointsResult.valid) {
        callback(new Error('展示跨度至少需要 1 天（24 小时）'))
      } else {
        callback()
      }
    },
    trigger: 'change',
  }],
  linkUrl: [{ type: 'url', message: '请输入正确的链接格式', trigger: 'blur' }],
}

// 上传配置
const uploadAction = '/api/upload/image'
const uploadHeaders = computed(() => {
  const token = localStorage.getItem('merchant_token')
  return token ? { Authorization: 'Bearer ' + token } : {}
})

const beforeUpload = (file) => {
  const isImage = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)
  if (!isImage) {
    ElMessage.error('只支持 JPG/PNG/GIF/WebP 格式')
    return false
  }
  const isLt20M = file.size / 1024 / 1024 < 20
  if (!isLt20M) {
    ElMessage.error('图片大小不能超过 20MB')
    return false
  }
  return true
}

const onUploadSuccess = (res) => {
  if (res.code === 200 || res.code === 201) {
    form.value.imageUrl = res.data?.url || res.url || ''
    ElMessage.success('图片上传成功')
  } else {
    ElMessage.error(res.message || '上传失败')
  }
}

const onUploadError = (err) => {
  const errMsg = err.message || err || '未知错误'
  console.error('图片上传失败:', errMsg)
  ElMessage.error('图片上传失败: ' + (typeof errMsg === 'string' ? errMsg : '未知错误'))
}

// 搜索帖子
const searchPosts = async (keyword) => {
  searchingPosts.value = true
  try {
    const params = { page: 1, pageSize: 20, status: 'active' }
    if (keyword) params.keyword = keyword
    const res = await getMerchantPosts(params)
    const data = res.data
    postOptions.value = Array.isArray(data) ? data : (data?.list || [])
  } catch (e) {
    console.error('搜索帖子失败:', e)
  } finally {
    searchingPosts.value = false
  }
}

// 加载编辑数据
onMounted(async () => {
  if (isEdit.value) {
    try {
      const res = await getRotationDetail(route.params.id)
      const d = res.data || res
      const editStart = d.startTime ? clearSeconds(new Date(d.startTime)) : null
      const editEnd = d.endTime ? clearSeconds(new Date(d.endTime)) : null
      form.value = {
        title: d.title || '',
        description: d.description || '',
        imageUrl: d.imageUrl || '',
        dateRange: editStart && editEnd ? [editStart, editEnd] : null,
        linkType: d.linkPostId ? 'post' : (d.linkUrl ? 'url' : 'none'),
        linkPostId: d.linkPostId || null,
        linkUrl: d.linkUrl || '',
      }
      // 编辑模式重新计算积分
      if (editStart && editEnd) {
        calculatePoints(editStart, editEnd)
      }
    } catch (e) {
      ElMessage.error('加载轮播信息失败')
    }
  }
})

const handleSubmit = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  // 构建 payload
  const [start, end] = form.value.dateRange
  const payload = {
    title: form.value.title,
    description: form.value.description,
    imageUrl: form.value.imageUrl,
    // 发送 ISO 字符串，秒和毫秒已清零
    startTime: clearSeconds(start).toISOString(),
    endTime: clearSeconds(end).toISOString(),
  }
  if (form.value.linkType === 'post') payload.linkPostId = form.value.linkPostId
  if (form.value.linkType === 'url') payload.linkUrl = form.value.linkUrl

  submitting.value = true
  try {
    if (isEdit.value) {
      await updateRotation(route.params.id, payload)
      ElMessage.success('保存成功')
    } else {
      await createRotation(payload)
      ElMessage.success('提交成功，等待运营审核')
    }
    router.push('/rotation/list')
  } catch (e) {
    // 优先显示服务端返回的错误消息
    const serverMsg = e.response?.data?.message || e.response?.data?.msg || ''
    ElMessage.error(serverMsg || e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.page-header { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.page-header h3 { margin: 0; }
.upload-placeholder {
  width: 300px; height: 150px; border: 2px dashed #dcdfe6;
  border-radius: 8px; display: flex; flex-direction: column;
  align-items: center; justify-content: center; color: #999; cursor: pointer;
  gap: 8px; background: #fafafa;
}
.upload-placeholder:hover { border-color: #409eff; color: #409eff; }
.image-uploader { display: flex; }
.form-tip { font-size: 12px; color: #999; margin-top: 4px; }
</style>
