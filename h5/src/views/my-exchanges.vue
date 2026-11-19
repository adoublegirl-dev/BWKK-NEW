<template>
  <div class="my-exchanges-page">
    <van-nav-bar title="我的代金券" left-arrow @click-left="onClickLeft" />

    <div class="content">
      <van-pull-refresh v-model="refreshing" @refresh="onRefresh">
        <van-list v-model:loading="loading" :finished="finished" @load="loadMore">
          <div v-for="item in list" :key="item.id" class="voucher-card" @click="showVoucherDetail(item)">
            <div class="voucher-left">
              <div class="voucher-value">{{ item.faceValue }}<span class="unit">积分</span></div>
              <div class="voucher-batch">{{ item.batch?.name || '代金券' }}</div>
            </div>
            <div class="voucher-right">
              <div class="voucher-code">{{ item.redeemCode }}</div>
              <div class="voucher-expire">有效期至 {{ formatDate(item.validUntil) }}</div>
              <van-tag :type="item.status === 'unused' ? 'success' : item.status === 'used' ? 'info' : 'danger'" size="small">
                {{ { unused: '可使用', used: '已使用', expired: '已过期' }[item.status] || item.status }}
              </van-tag>
            </div>
          </div>
          <van-empty v-if="!loading && list.length === 0" description="暂无代金券" />
        </van-list>
      </van-pull-refresh>
    </div>

    <!-- 代金券详情弹窗（含二维码） -->
    <van-popup v-model:show="showDetail" position="bottom" round :style="{ maxHeight: '80vh' }">
      <div class="detail-popup" v-if="selectedVoucher">
        <div class="detail-header">
          <div class="detail-value">{{ selectedVoucher.faceValue }}<span class="unit">积分</span></div>
          <div class="detail-name">{{ selectedVoucher.batch?.name || '代金券' }}</div>
        </div>
        
        <div class="detail-qr" v-if="selectedVoucher.status === 'unused'">
          <canvas ref="qrCanvas" class="qr-canvas"></canvas>
          <div class="qr-tip">出示此二维码，商家扫码即可核销</div>
        </div>

        <div class="detail-code-section">
          <div class="detail-label">兑换码</div>
          <div class="detail-code">{{ selectedVoucher.redeemCode }}</div>
          <van-button size="small" plain type="primary" @click="copyCode">复制</van-button>
        </div>

        <div class="detail-info">
          <van-cell title="状态" :value="{ unused: '可使用', used: '已使用', expired: '已过期' }[selectedVoucher.status]" />
          <van-cell title="有效期至" :value="formatDate(selectedVoucher.validUntil)" />
        </div>

        <div class="detail-close">
          <van-button round block @click="showDetail = false">关闭</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import { ref, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import { showToast, showSuccessToast } from 'vant'
import request from '@/utils/request'
import QRCode from 'qrcode'

const router = useRouter()

const list = ref([])
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const page = ref(1)

const showDetail = ref(false)
const selectedVoucher = ref(null)
const qrCanvas = ref(null)

async function loadList(isRefresh = false) {
  if (isRefresh) {
    page.value = 1
    list.value = []
    finished.value = false
  }
  loading.value = true
  try {
    const res = await request.get('/shop/my-vouchers', {
      params: { page: page.value, pageSize: 20 }
    })
    const data = res.data?.list || res.data || []
    if (isRefresh) {
      list.value = data
    } else {
      list.value.push(...data)
    }
    if (data.length < 20) {
      finished.value = true
    } else {
      page.value++
    }
  } catch (e) {
    showToast('加载失败')
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
  }
}

function loadMore() {
  loadList()
}

function onRefresh() {
  loadList(true)
}

async function showVoucherDetail(item) {
  selectedVoucher.value = item
  showDetail.value = true
  
  if (item.status === 'unused') {
    await nextTick()
    generateQR(item.redeemCode)
  }
}

async function generateQR(code) {
  await nextTick()
  if (!qrCanvas.value) return
  try {
    // 二维码内容： redeem URL
    const qrContent = `https://bwkk.zhaguzhagu.com/redeem/${code}`
    await QRCode.toCanvas(qrCanvas.value, qrContent, {
      width: 200,
      margin: 2,
      color: { dark: '#333333', light: '#ffffff' }
    })
  } catch (e) {
    console.error('QR生成失败:', e)
  }
}

function copyCode() {
  if (!selectedVoucher.value) return
  navigator.clipboard.writeText(selectedVoucher.value.redeemCode).then(() => {
    showSuccessToast('已复制兑换码')
  }).catch(() => {
    // 降级方案
    const input = document.createElement('input')
    input.value = selectedVoucher.value.redeemCode
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
    showSuccessToast('已复制兑换码')
  })
}

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('zh-CN')
}

function onClickLeft() {
  router.back()
}
</script>

<style scoped>
.my-exchanges-page {
  min-height: 100vh;
  background: #f5f5f5;
}
.content {
  padding: 12px;
}
.voucher-card {
  display: flex;
  background: white;
  border-radius: 12px;
  margin-bottom: 12px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
  cursor: pointer;
}
.voucher-left {
  background: linear-gradient(135deg, #ff6034 0%, #ee0a24 100%);
  color: white;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 100px;
}
.voucher-value {
  font-size: 28px;
  font-weight: 700;
}
.unit {
  font-size: 12px;
  font-weight: 400;
  margin-left: 2px;
}
.voucher-batch {
  font-size: 11px;
  opacity: 0.9;
  margin-top: 4px;
  text-align: center;
}
.voucher-right {
  padding: 12px 16px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.voucher-code {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 3px;
  color: #333;
}
.voucher-expire {
  font-size: 12px;
  color: #999;
}

/* 详情弹窗 */
.detail-popup {
  padding: 24px;
}
.detail-header {
  text-align: center;
  padding-bottom: 16px;
  border-bottom: 1px solid #eee;
}
.detail-value {
  font-size: 36px;
  font-weight: 700;
  color: #ee0a24;
}
.detail-name {
  font-size: 14px;
  color: #999;
  margin-top: 4px;
}
.detail-qr {
  text-align: center;
  padding: 20px 0;
}
.qr-canvas {
  border-radius: 8px;
}
.qr-tip {
  font-size: 12px;
  color: #999;
  margin-top: 8px;
}
.detail-code-section {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 0;
}
.detail-label {
  font-size: 13px;
  color: #999;
}
.detail-code {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 4px;
  color: #333;
}
.detail-info {
  margin-top: 8px;
}
.detail-close {
  padding: 16px 0 8px;
}
</style>
