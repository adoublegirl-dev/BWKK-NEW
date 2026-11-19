<template>
  <div class="merchant-redeem-page">
    <van-nav-bar title="扫码核销" left-arrow @click-left="onClickLeft" />

    <div class="redeem-content">
      <!-- 扫码区域 -->
      <div class="scan-section">
        <div v-if="scanMode === 'camera' && !voucherInfo" class="camera-container">
          <div class="camera-viewport">
            <video ref="videoEl" id="scanVideo" autoplay playsinline muted></video>
            <canvas ref="canvasEl" id="scanCanvas" style="display:none;"></canvas>
            <!-- 扫描框 -->
            <div class="scan-overlay">
              <div class="scan-frame">
                <div class="scan-line"></div>
              </div>
              <div class="scan-tip">将二维码放入框内自动识别</div>
            </div>
          </div>
          <div class="camera-actions">
            <van-button size="small" icon="replay" @click="switchCamera">切换摄像头</van-button>
            <van-button size="small" icon="edit" @click="switchToManual">手动输入</van-button>
          </div>
        </div>

        <div v-if="scanMode !== 'camera' && !voucherInfo" class="manual-input">
          <van-field
            v-model="redeemCode"
            label="兑换码"
            placeholder="请输入8位兑换码"
            maxlength="8"
            clearable
            :formatter="codeFormatter"
          />
          <van-button type="primary" block :loading="querying" @click="queryVoucher" style="margin-top:12px;">
            查询代金券
          </van-button>
          <div class="switch-link" @click="switchToCamera">
            <van-icon name="scan" /> 使用摄像头扫码
          </div>
        </div>
      </div>

      <!-- 查询结果 -->
      <div v-if="voucherInfo" class="voucher-result">
        <div class="result-card">
          <div class="result-header">
            <span class="result-title">代金券详情</span>
            <van-tag :type="statusTagType(voucherInfo.status)">{{ statusText(voucherInfo.status) }}</van-tag>
          </div>
          <van-cell title="面值" :value="voucherInfo.faceValue + ' 积分'" />
          <van-cell title="兑换码" :value="voucherInfo.redeemCode" />
          <van-cell title="批次" :value="voucherInfo.batch?.name || '-'" />
          <van-cell title="有效期" :value="voucherInfo.validUntil ? formatDate(voucherInfo.validUntil) : '永久有效'" />
          <van-cell title="状态" :value="statusText(voucherInfo.status)" />
        </div>

        <!-- 核销完成展示 -->
        <div v-if="voucherInfo.status === 'redeemed'" class="redeem-success">
          <van-icon name="checked" size="48" color="#07c160" />
          <div class="success-text">核销成功</div>
          <div class="success-time" v-if="voucherInfo.redeemedAt">
            核销时间: {{ formatTime(voucherInfo.redeemedAt) }}
          </div>
          <van-button type="primary" block style="margin-top: 16px;" @click="restartScan">
            继续扫描下一张
          </van-button>
        </div>
        <!-- 核销按钮 -->
        <van-button
          v-else-if="canRedeem"
          type="danger"
          block
          :loading="redeeming"
          @click="handleRedeem"
          style="margin-top:12px;"
        >
          确认核销
        </van-button>
        <van-notice-bar v-else left-icon="info-o" :text="'该代金券' + statusText(voucherInfo.status) + '，无法核销'" />
      </div>

      <!-- 核销历史 -->
      <div class="history-section" v-if="history.length">
        <div class="section-title">核销记录</div>
        <van-cell
          v-for="item in history"
          :key="item.id"
          :title="item.redeemCode"
          :value="formatTime(item.redeemedAt)"
          :label="'面值 ' + item.faceValue + ' 积分'"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showSuccessToast, showFailToast, showConfirmDialog } from 'vant'
import { queryVoucherByCode, redeemVoucher, getRedeemHistory } from '@/api/shop'
import jsQR from 'jsqr'

const router = useRouter()
const redeemCode = ref('')
const voucherInfo = ref(null)
const querying = ref(false)
const redeeming = ref(false)
const history = ref([])
const scanMode = ref('camera') // 'camera' | 'manual'

// 摄像头相关
const videoEl = ref(null)
const canvasEl = ref(null)
let stream = null
let scanTimer = null
let facingMode = 'environment' // 后置摄像头

function onClickLeft() {
  router.back()
}

// ==================== 状态映射 ====================

function statusText(status) {
  const map = {
    unused: '未使用',
    assigned: '未使用',
    redeemed: '已核销',
    expired: '已过期'
  }
  return map[status] || status
}

function statusTagType(status) {
  const map = {
    unused: 'success',
    assigned: 'success',
    redeemed: 'danger',
    expired: 'default'
  }
  return map[status] || 'default'
}

const canRedeem = computed(() => {
  return voucherInfo.value && (voucherInfo.value.status === 'assigned' || voucherInfo.value.status === 'unused')
})

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('zh-CN')
}

function formatTime(d) {
  if (!d) return ''
  return new Date(d).toLocaleString('zh-CN')
}

function codeFormatter(val) {
  return val.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '')
}

// ==================== 摄像头实时扫码 ====================

async function startCamera() {
  console.log('[扫码] 尝试启动摄像头, facingMode:', facingMode)
  
  // 检查浏览器是否支持 getUserMedia
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    console.warn('[扫码] 浏览器不支持 getUserMedia，切换到手动输入')
    showToast('当前浏览器不支持摄像头扫码，请手动输入')
    scanMode.value = 'manual'
    return
  }

  try {
    // 先停止之前的流
    stopCamera()

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: facingMode,
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    })
    
    console.log('[扫码] 摄像头流获取成功')

    await nextTick()
    
    const video = videoEl.value
    if (!video) {
      console.error('[扫码] video 元素未找到')
      return
    }

    video.srcObject = stream
    await video.play()
    console.log('[扫码] 视频播放成功, video尺寸:', video.videoWidth, 'x', video.videoHeight)

    // 开始逐帧扫描
    startScanning()

  } catch (err) {
    console.error('[扫码] 摄像头启动失败:', err.name, err.message)
    
    if (err.name === 'NotAllowedError') {
      showToast('摄像头权限被拒绝，请在浏览器设置中允许访问摄像头')
    } else if (err.name === 'NotFoundError') {
      showToast('未找到摄像头设备')
    } else if (err.name === 'NotReadableError') {
      showToast('摄像头被其他应用占用')
    } else {
      showToast('摄像头启动失败: ' + err.message)
    }
    
    // 降级到手动输入
    scanMode.value = 'manual'
  }
}

function stopCamera() {
  console.log('[扫码] 停止摄像头')
  
  if (scanTimer) {
    cancelAnimationFrame(scanTimer)
    scanTimer = null
  }
  
  if (stream) {
    stream.getTracks().forEach(track => {
      track.stop()
      console.log('[扫码] 停止轨道:', track.label)
    })
    stream = null
  }
}

function startScanning() {
  console.log('[扫码] 开始逐帧扫描')
  
  const video = videoEl.value
  const canvas = canvasEl.value
  if (!video || !canvas) {
    console.error('[扫码] video 或 canvas 元素未找到')
    return
  }

  let scanCount = 0

  function scanFrame() {
    if (!stream || !video.videoWidth) {
      scanTimer = requestAnimationFrame(scanFrame)
      return
    }

    scanCount++
    
    // 每3帧扫描一次，减少CPU占用
    if (scanCount % 3 !== 0) {
      scanTimer = requestAnimationFrame(scanFrame)
      return
    }

    const ctx = canvas.getContext('2d')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert'
    })

    if (code && code.data) {
      console.log('[扫码] 识别成功! 内容:', code.data)
      onScanSuccess(code.data)
      return // 停止扫描
    }

    // 继续扫描
    scanTimer = requestAnimationFrame(scanFrame)
  }

  scanTimer = requestAnimationFrame(scanFrame)
}

async function onScanSuccess(data) {
  console.log('[扫码] 扫描结果:', data)
  
  // 扫码成功后关闭摄像头，释放资源
  stopCamera()

  let scannedCode = data.trim()
  
  // 解析 URL 格式: https://bwkk.zhaguzhagu.com/redeem/XXXXXXXX
  if (scannedCode.includes('/redeem/')) {
    scannedCode = scannedCode.split('/redeem/')[1].split(/[?#]/)[0]
  }
  
  scannedCode = scannedCode.toUpperCase()
  console.log('[扫码] 提取代金券码:', scannedCode)

  if (scannedCode.length === 8 && /^[A-HJ-NP-Z2-9]{8}$/.test(scannedCode)) {
    redeemCode.value = scannedCode
    showSuccessToast('识别成功')
    await doQuery()
  } else {
    console.warn('[扫码] 码格式不匹配:', scannedCode)
    showFailToast('不是有效的代金券码')
    // 格式不匹配，重新打开摄像头继续扫描
    setTimeout(() => {
      if (scanMode.value === 'camera') {
        startCamera()
      }
    }, 1500)
  }
}

function switchCamera() {
  facingMode = facingMode === 'environment' ? 'user' : 'environment'
  console.log('[扫码] 切换摄像头至:', facingMode)
  startCamera()
}

function switchToManual() {
  console.log('[扫码] 切换到手动输入模式')
  stopCamera()
  scanMode.value = 'manual'
}

async function switchToCamera() {
  console.log('[扫码] 切换到摄像头扫码模式')
  scanMode.value = 'camera'
  await nextTick()
  startCamera()
}

// ==================== 查询代金券 ====================

async function doQuery() {
  if (redeemCode.value.length < 8) {
    showFailToast('兑换码至少8位')
    return
  }
  // 查询时确保摄像头已关闭
  stopCamera()
  querying.value = true
  try {
    const code = redeemCode.value.toUpperCase()
    console.log('[核销] 查询兑换码:', code)
    const res = await queryVoucherByCode(code)
    voucherInfo.value = res.data || res
    console.log('[核销] 查询结果:', voucherInfo.value)
  } catch (e) {
    console.error('[核销] 查询失败:', e)
    showFailToast(e.message || '查询失败')
    // 查询失败时不清空已有数据（核销后重查可能因状态变化失败）
    // 只有在首次查询（没有旧数据）时才清空
    if (!voucherInfo.value) {
      voucherInfo.value = null
    }
  } finally {
    querying.value = false
  }
}

async function queryVoucher() {
  await doQuery()
}

// ==================== 核销 ====================

async function handleRedeem() {
  if (!voucherInfo.value) return
  try {
    await showConfirmDialog({
      title: '确认核销',
      message: `确认核销兑换码 ${voucherInfo.value.redeemCode}？面值 ${voucherInfo.value.faceValue} 积分。此操作不可撤销。`,
      confirmButtonText: '确认核销',
      cancelButtonText: '取消',
    })
  } catch { return }

  redeeming.value = true
  try {
    console.log('[核销] 执行核销:', voucherInfo.value.redeemCode)
    await redeemVoucher({ redeemCode: voucherInfo.value.redeemCode })
    showSuccessToast('核销成功')
    // 核销成功后直接更新状态，不再重新查询（避免查询失败导致voucherInfo被清空）
    if (voucherInfo.value) {
      voucherInfo.value = { ...voucherInfo.value, status: 'redeemed', redeemedAt: new Date().toISOString() }
    }
    console.log('[核销] 核销完成，状态已更新为 redeemed')
    loadHistory()
    // 不自动重开扫描，停留在核销成功页面
    // 用户点击"继续扫描下一张"时通过 restartScan 重新开始
  } catch (e) {
    console.error('[核销] 核销失败:', e)
    showFailToast(e.message || '核销失败')
  } finally {
    redeeming.value = false
  }
}

// 重新开始扫描（核销完成后继续扫下一张）
function restartScan() {
  console.log('[核销] 重新开始扫描')
  stopCamera()  // 确保先关闭已有摄像头
  voucherInfo.value = null
  redeemCode.value = ''
  if (scanMode.value === 'camera') {
    startCamera()
  }
}

// ==================== 历史记录 ====================

async function loadHistory() {
  try {
    const res = await getRedeemHistory({ page: 1, pageSize: 10 })
    history.value = Array.isArray(res) ? res : (res?.data?.list || res?.data || [])
  } catch (e) {
    // 静默
  }
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadHistory()
  // 默认尝试摄像头扫码
  startCamera()
})

onBeforeUnmount(() => {
  stopCamera()
})
</script>

<style scoped>
.merchant-redeem-page { min-height: 100vh; background: #f5f5f5; }
.redeem-content { padding: 12px 16px; }

/* 摄像头区域 */
.camera-container { margin-bottom: 16px; }
.camera-viewport {
  position: relative;
  width: 100%;
  aspect-ratio: 4/3;
  background: #000;
  border-radius: 12px;
  overflow: hidden;
}
.camera-viewport video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 扫描框 */
.scan-overlay {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  pointer-events: none;
}
.scan-frame {
  width: 220px;
  height: 220px;
  border: 2px solid rgba(255,255,255,0.6);
  border-radius: 12px;
  position: relative;
  box-shadow: 0 0 0 9999px rgba(0,0,0,0.4);
}
.scan-line {
  position: absolute;
  top: 0;
  left: 10%;
  width: 80%;
  height: 2px;
  background: linear-gradient(90deg, transparent, #07c160, transparent);
  animation: scanMove 2s linear infinite;
}
@keyframes scanMove {
  0% { top: 0; }
  100% { top: 100%; }
}
.scan-tip {
  color: rgba(255,255,255,0.8);
  font-size: 13px;
  margin-top: 12px;
  text-shadow: 0 1px 2px rgba(0,0,0,0.5);
}

.camera-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  justify-content: center;
}

/* 手动输入 */
.manual-input {
  background: white;
  border-radius: 12px;
  padding: 16px;
}
.switch-link {
  text-align: center;
  margin-top: 12px;
  color: #1989fa;
  font-size: 14px;
  cursor: pointer;
}

/* 查询结果 */
.voucher-result { margin-top: 16px; }
.result-card {
  background: white;
  border-radius: 12px;
  overflow: hidden;
}
.result-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #f0f0f0;
}
.result-title { font-weight: 500; font-size: 15px; }

/* 历史记录 */
.history-section { margin-top: 24px; }
.section-title {
  font-size: 14px;
  color: #999;
  margin-bottom: 8px;
}
.redeem-success {
  text-align: center;
  padding: 24px 0;
}
.redeem-success .success-text {
  font-size: 18px;
  font-weight: 600;
  color: #07c160;
  margin-top: 8px;
}
.redeem-success .success-time {
  font-size: 13px;
  color: #999;
  margin-top: 4px;
}
</style>

