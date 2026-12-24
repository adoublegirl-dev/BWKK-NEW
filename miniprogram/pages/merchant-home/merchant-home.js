const merchantList = require('../../utils/merchant-list');
const merchantApi = require('../../services/merchant');
const userApi = require('../../services/user');
const paymentApi = require('../../services/payment');

const BATCH_STATUS = {
  active: '有效',
  disabled: '已禁用',
  expired: '已过期',
};

Page({
  loadNext:merchantList.loadNext,
  data: {
    isMerchant: false,
    merchantName: '',
    merchantDesc: '',
    availablePoints: 0,
    batches: [],
    history: [],
    loading: true,
    checked: false,
  },

  onShow() {
    this.loadAll();
  },

  onPullDownRefresh() {
    this.loadAll().then(() => wx.stopPullDownRefresh());
  },

  maskCode(code) {
    if (!code || code.length < 8) return code || '';
    return merchantList.mask(code);
  },

  formatTime(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  },

  loadAll() {
    this.setData({ loading: true });
    return userApi.getProfile()
      .then((res) => {
        const d = res.data || {};
        const isMerchant = d.role === 'merchant';
        this.setData({
          isMerchant,
          merchantName: d.merchantName || d.nickname || '商家',
          merchantDesc: d.merchantDesc || '',
          checked: true,
        });
        if (!isMerchant) {
          this.setData({ loading: false });
          return null;
        }
        return Promise.all([
          paymentApi.getBalance().catch(() => ({ data: {} })),
          merchantApi.getBatches({ pageSize: 20 }).catch(() => ({ data: [] })),
          merchantApi.getRedeemHistory({ page: 1, pageSize: 10 }).catch(() => ({ data: [] })),
        ]).then(([balRes, batchRes, hisRes]) => {
          const bal = balRes.data || {};
          const rawBatches = Array.isArray(batchRes.data) ? batchRes.data : [];
          const rawHistory = Array.isArray(hisRes.data) ? hisRes.data : [];

          const batches = rawBatches.map((b) => ({
            ...b,
            statusText: BATCH_STATUS[b.status] || b.status,
            active: b.status === 'active',
          }));

          const history = rawHistory.map((h) => ({
            ...h,
            maskedCode: this.maskCode(h.redeemCode),
            timeText: this.formatTime(h.redeemedAt),
          }));

          this.setData({
            availablePoints: bal.availablePoints != null ? bal.availablePoints : (bal.totalPoints || 0),
            batches, batchesMore:rawBatches.length===20,
            history, historyMore:rawHistory.length===10,
            loading: false,
          });
        });
      })
      .catch(() => {
        this.setData({ loading: false, checked: true });
      });
  },

  onGoRedeem() {
    wx.navigateTo({ url: '/pages/merchant-redeem/merchant-redeem' });
  },

  onGoExchanges() {
    wx.navigateTo({ url: '/pages/my-exchanges/my-exchanges' });
  },

  onGoVouchers() {
    wx.navigateTo({ url: '/pages/my-vouchers/my-vouchers' });
  },

  onGoAccount() {
    wx.navigateTo({ url: '/pages/merchant-account/merchant-account' });
  },
});
