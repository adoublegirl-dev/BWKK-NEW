<template>
  <div class="my-vouchers-page">
    <van-nav-bar title="我的代金券" left-arrow @click-left="onClickLeft" />

    <div class="voucher-tabs">
      <van-tabs v-model:active="activeTab" @change="onTabChange">
        <van-tab title="未使用" name="unused" />
        <van-tab title="已使用" name="used" />
        <van-tab title="已过期" name="expired" />
      </van-tabs>
    </div>

    <div class="voucher-list" v-if="filteredVouchers.length">
      <div v-for="item in filteredVouchers" :key="item.id" class="voucher-card" @click="showVoucherDetail(item)">
        <div class="voucher-left" :class="item.status">
          <div class="voucher-value">{{ item.faceValue }}<span class="unit">积分</span></div>
        </div>
        <div class="voucher-right">
          <div class="voucher-name">{{ item.batch?.name || '代金券' }}</div>
          <div class="voucher-code">兑换码: <span class="code-text">{{ item.redeemCode }}</span></div>
          <div class="voucher-expire" v-if="item.validUntil">
            有效期至: {{ formatDate(item.validUntil) }}
          </div>
          <van-tag :type="statusTagType(item.status)" size="small" class="voucher-status">
            {{ statusText(item.status) }}
          </van-tag>
        </div>
      </div>
    </div>
    <van-empty v-else :description="activeTab === 'unused' ? '暂无可用代金券' : '暂无记录'" :image-size="80" />

    <!-- 代金券详情弹窗（含二维码） -->
    <van-popup v-model:show="showDetail" position="bottom" round :style="{ maxHeight: '80vh' }">
      <div class="detail-popup" v-if="selectedVoucher">
        <div class="detail-header">
          <div class="detail-value">{{ selectedVoucher.faceValue }}<span class="unit">积分</span></div>
          <div class="detail-name">{{ selectedVoucher.batch?.name || '代金券' }}</div>
          <van-tag :type="statusTagType(selectedVoucher.status)" size="medium" style="margin-top: 8px;">
            {{ statusText(selectedVoucher.status) }}
          </van-tag>
        </div>

        <div class="qrcode-section" v-if="selectedVoucher.status === 'assigned'">
          <div class="qrcode-wrapper">
            <canvas ref="qrcodeCanvas" id="qrcodeCanvas"></canvas>
          </div>
          <div class="qrcode-tip">出示此二维码给商家扫描核销</div>
          <div class="detail-code">{{ selectedVoucher.redeemCode }}</div>
          <div class="qrcode-tip" style="margin-top:4px;font-size:11px;color:#bbb;">也可让商家手动输入兑换码</div>
        </div>

        <div class="detail-info" v-if="selectedVoucher.status !== 'assigned'">
          <van-cell title="兑换码" :value="selectedVoucher.redeemCode" />
          <van-cell title="状态" :value="statusText(selectedVoucher.status)" />
          <van-cell title="有效期" :value="selectedVoucher.validUntil ? formatDate(selectedVoucher.validUntil) : '永久有效'" v-if="selectedVoucher.validUntil" />
          <van-cell title="核销时间" :value="formatDateTime(selectedVoucher.redeemedAt)" v-if="selectedVoucher.redeemedAt" />
        </div>

        <div class="detail-info" v-if="selectedVoucher.status === 'assigned' && selectedVoucher.validUntil">
          <van-cell title="有效期至" :value="formatDate(selectedVoucher.validUntil)" />
        </div>

        <div style="padding: 16px; text-align: center;">
          <van-button type="default" block @click="showDetail = false">关闭</van-button>
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onActivated, onBeforeUnmount , watch } from 'vue'
import { useRouter } from 'vue-router'
import { showToast } from 'vant'
import { getMyVouchers , getVoucherStatus } from '@/api/shop'
import QRCode from 'qrcode'

const router = useRouter()
const activeTab = ref('unused')
const vouchers = ref([])
const loading = ref(false)
const showDetail = ref(false)
const selectedVoucher = ref(null)

function onClickLeft() {
  router.back()
}

// 状态映射：数据库状态 → 用户可见文字
function statusText(status) {
  const map = {
    unused: '未使用',
    assigned: '未使用',   // assigned 在用户视角就是"未使用"（已分配但未核销）
    redeemed: '已使用',   // redeemed 才是真正的"已使用"（已核销）
    expired: '已过期'
  }
  return map[status] || status
}

function statusTagType(status) {
  const map = {
    unused: 'success',
    assigned: 'success',  // assigned 也是可用状态
    redeemed: 'danger',
    expired: 'default'
  }
  return map[status] || 'default'
}

// 根据 tab 筛选代金券
// "未使用" tab 显示 unused + assigned
// "已使用" tab 显示 redeemed
// "已过期" tab 显示 expired
const filteredVouchers = computed(() => {
  if (activeTab.value === 'unused') {
    return vouchers.value.filter(v => v.status === 'unused' || v.status === 'assigned')
  } else if (activeTab.value === 'used') {
    return vouchers.value.filter(v => v.status === 'redeemed')
  } else if (activeTab.value === 'expired') {
    return vouchers.value.filter(v => v.status === 'expired')
  }
  return vouchers.value
})

function formatDate(d) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('zh-CN')
}

function formatDateTime(d) {
  if (!d) return ''
  return new Date(d).toLocaleString('zh-CN')
}

async function loadVouchers() {
  loading.value = true
  try {
    // 加载所有代金券（不按status筛选），前端用 computed 分组
    const res = await getMyVouchers({ pageSize: 100 })
    vouchers.value = Array.isArray(res) ? res : (res?.data?.list || res?.list || res?.data || [])
  } catch (e) {
    console.error('加载代金券失败', e)
    vouchers.value = []
  } finally {
    loading.value = false
  }
}

function onTabChange() {
  // 前端筛选，不需要重新请求
}

async function showVoucherDetail(item) {
  selectedVoucher.value = item
  showDetail.value = true

  // assigned 状态才展示二维码（未使用可出示给商家扫码核销）
  if (item.status === 'assigned') {
    await nextTick()
    generateQRCode(item.redeemCode)
  }
}

async function generateQRCode(code) {
  try {
    const canvas = document.getElementById('qrcodeCanvas')
    if (!canvas) return
    const qrContent = `https://bwkk.zhaguzhagu.com/redeem/${code}`
    await QRCode.toCanvas(canvas, qrContent, {
      width: 256,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#000000', light: '#ffffff' }
    })
  } catch (e) {
    console.error('生成二维码失败', e)
  }
}

onMounted(loadVouchers)

// 从其他页面返回时刷新数据（确保核销状态同步）
onActivated(loadVouchers)

// Voucher detail polling: detect redemption status changes in real-time
let pollingTimer = null

function startVoucherPolling() {
  stopVoucherPolling()
  if (!selectedVoucher.value || selectedVoucher.value.status !== 'assigned') return
  console.log('[MyVouchers] Start polling, code:', selectedVoucher.value.redeemCode)
  pollingTimer = setInterval(async () => {
    try {
      const code = selectedVoucher.value.redeemCode
      const res = await getVoucherStatus(code)
      const updated = res.data || res  // getVoucherStatus: interceptor strips outer layer, res = data directly
      console.log('[MyVouchers] Poll result:', updated.status)
      if (updated.status === 'redeemed') {
        selectedVoucher.value = updated
        const idx = vouchers.value.findIndex(v => v.redeemCode === code)
        if (idx !== -1) {
          vouchers.value[idx] = { ...vouchers.value[idx], status: 'redeemed', redeemedAt: updated.redeemedAt }
        }
        stopVoucherPolling()
        showSuccessToast('\u4ee3\u91d1\u5238\u5df2\u6838\u9500\u6210\u529f')
      }
    } catch (e) {
      console.error('[MyVouchers] Poll error:', e)
    }
  }, 5000)
}

function stopVoucherPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer)
    pollingTimer = null
    console.log('[MyVouchers] Stop polling')
  }
}

watch(showDetail, (val) => {
  if (val && selectedVoucher.value?.status === 'assigned') {
    startVoucherPolling()
  } else {
    stopVoucherPolling()
  }
})

onBeforeUnmount(() => {
  stopVoucherPolling()
})


// Voucher detail polling: detect redemption status changes


// 代金券详情弹窗轮询：实时检测核销状态变化

</script>

<style scoped>
.my-vouchers-page { min-height: 100vh; background: #f5f5f5; }
.voucher-tabs { background: white; }
.voucher-list { padding: 12px 16px; }
.voucher-card {
  display: flex;
  background: white;
  border-radius: 12px;
  overflow: hidden;
  margin-bottom: 10px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.06);
  cursor: pointer;
  transition: transform 0.15s;
}
.voucher-card:active { transform: scale(0.98); }
.voucher-left {
  width: 90px;
  background: linear-gradient(135deg, #ff6034 0%, #ee0a24 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 22px;
  font-weight: 700;
  flex-shrink: 0;
}
.voucher-left.expired {
  background: linear-gradient(135deg, #c0c0c0 0%, #999 100%);
}
.voucher-left.redeemed {
  background: linear-gradient(135deg, #b0b0b0 0%, #888 100%);
}
.voucher-left .unit { font-size: 12px; font-weight: 400; margin-left: 2px; }
.voucher-right { padding: 12px; flex: 1; position: relative; }
.voucher-name { font-size: 15px; font-weight: 500; color: #333; }
.voucher-code { font-size: 12px; color: #999; margin-top: 4px; }
.voucher-code .code-text { font-family: monospace; color: #666; letter-spacing: 1px; }
.voucher-expire { font-size: 11px; color: #bbb; margin-top: 2px; }
.voucher-status { position: absolute; top: 12px; right: 12px; }

.detail-popup { padding: 24px; }
.detail-header { text-align: center; margin-bottom: 20px; }
.detail-value { font-size: 36px; font-weight: 700; color: #ee0a24; }
.detail-value .unit { font-size: 14px; font-weight: 400; }
.detail-name { font-size: 15px; color: #666; margin-top: 4px; }
.qrcode-section { text-align: center; margin: 20px 0; }
.qrcode-wrapper { display: inline-block; padding: 12px; background: white; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
.qrcode-tip { font-size: 13px; color: #999; margin-top: 10px; }
.detail-code { font-family: monospace; font-size: 20px; font-weight: 700; letter-spacing: 3px; color: #333; margin-top: 8px; }
.detail-info { margin-top: 16px; border-radius: 12px; overflow: hidden; }
</style>

