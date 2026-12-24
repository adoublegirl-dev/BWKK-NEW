const merchantList = require('../../utils/merchant-list');
const merchantApi = require('../../services/merchant');

// 兑换码字符集：排除了容易混淆的 I、O、0、1
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

const STATUS_TEXT = {
  unused: '未使用',
  assigned: '未使用',
  redeemed: '已核销',
  expired: '已过期',
};

Page({
  loadNext:merchantList.loadNext,
  data: {
    mode: 'scan',
    code: '',
    voucher: null,
    querying: false,
    redeeming: false,
    justRedeemed: false,
    canRedeem: false,
    statusText: '',
    history: [],
    loadingHistory: false,
  },

  onLoad() {
    this.loadHistory();
  },

  onShow() {
    if (this.data.justRedeemed) this.loadHistory();
  },

  /** 从扫码结果里提取兑换码 */
  extractCode(raw) {
    if (!raw) return '';
    let s = String(raw).trim();
    const idx = s.indexOf('/redeem/');
    if (idx >= 0) {
      s = s.substring(idx + '/redeem/'.length);
    }
    s = s.split(/[?#]/)[0].replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return s;
  },

  onSwitchMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (!mode || mode === this.data.mode) return;
    if (this.data.redeeming || this.data.querying) return;
    this.setData({ mode });
  },

  onScan() {
    if (this.data.redeeming || this.data.querying) return;
    wx.scanCode({
      scanType: ['qrCode'],
      success: (res) => {
        const code = this.extractCode(res.result);
        if (!CODE_PATTERN.test(code)) {
          wx.showToast({ title: '不是有效的代金券码', icon: 'none' });
          this.setData({ mode: 'manual' });
          return;
        }
        this.setData({ mode: 'scan' });
        this.setData({ code, voucher: null, justRedeemed: false });
        this.doQuery(code);
      },
      fail: (err) => {
        // 用户主动取消不提示
        const msg = (err && err.errMsg) || '';
        if (msg.indexOf('cancel') >= 0) return;
        wx.showToast({ title: '扫码失败，请手动输入兑换码', icon: 'none' });
        this.setData({ mode: 'manual' });
      },
    });
  },

  onCodeInput(e) {
    const v = (e.detail.value || '').toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '');
    this.setData({ code:v, voucher:null, canRedeem:false, justRedeemed:false });
  },

  onQueryTap() {
    if (this.data.querying || this.data.redeeming) return;
    const code = this.data.code;
    if (!CODE_PATTERN.test(code)) {
      wx.showToast({ title: '请输入 8 位兑换码', icon: 'none' });
      return;
    }
    this.doQuery(code);
  },

  doQuery(code) {
    this.setData({querying:true, voucher:null, canRedeem:false, justRedeemed:false});
    wx.showLoading({ title: '查询中...', mask: true });

    merchantApi.queryVoucherByCode(code)
      .then((res) => {
        wx.hideLoading();
        const v = res.data || null;
        if (!v) {
          wx.showToast({ title: '没有查到这张券', icon: 'none' });
          this.setData({ querying: false, voucher: null });
          return;
        }
        const status = v.status;
        const canRedeem = status === 'assigned';
        this.setData({
          voucher: {
            ...v,
            validText: v.validUntil ? this.formatDate(v.validUntil) : '长期有效',
            batchName: (v.batch && v.batch.name) || '-',
          },
          statusText: STATUS_TEXT[status] || status,
          canRedeem,
          querying: false,
          justRedeemed: false,
        });
      })
      .catch((err) => {
        wx.hideLoading();
        this.setData({ querying: false });
        // request.js 已经弹过 toast，这里不再重复
      });
  },

  formatDate(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  formatTime(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  },

  onRedeem() {
    const v = this.data.voucher;
    if (!v || !this.data.canRedeem || this.data.redeeming) return;

    wx.showModal({
      title: '确认核销',
      content: `核销兑换码 ${v.redeemCode}？面值 ${v.faceValue} 积分。\n核销后不可撤销，请再次核对。`,
      confirmText: '确认核销',
      cancelText: '再核对一下',
      confirmColor: '#A45312',
      success: (res) => {
        if (res.confirm) this.doRedeem();
      },
    });
  },

  doRedeem() {
    const v = this.data.voucher;
    if (!v) return;

    this.setData({ redeeming: true });
    wx.showLoading({ title: '核销中...', mask: true });

    merchantApi.redeemVoucher(v.redeemCode)
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '核销成功', icon: 'success' });
        this.setData({
          'voucher.status': 'redeemed',
          'voucher.redeemedAt': new Date().toISOString(),
          statusText: STATUS_TEXT.redeemed,
          canRedeem: false,
          justRedeemed: true,
          redeeming: false,
        });
        this.loadHistory();
      })
      .catch(() => {
        wx.hideLoading();
        this.setData({ redeeming: false });
      });
  },

  onNext() {
    this.setData({ mode: 'scan', code: '', voucher: null, justRedeemed: false, canRedeem: false, statusText: '' });
    this.onScan();
  },

  onReset() {
    this.setData({ mode: 'manual', code: '', voucher: null, justRedeemed: false, canRedeem: false, statusText: '' });
  },

  loadHistory() {
    this.setData({ loadingHistory: true });
    merchantApi.getRedeemHistory({ page: 1, pageSize: 10 })
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : [];
        const history = raw.map((h) => ({
          ...h,
          timeText: this.formatTime(h.redeemedAt),
        }));
        this.setData({history:history.map(h=>({...h,maskedCode:merchantList.mask(h.redeemCode)})), historyMore:raw.length===10, loadingHistory:false});
      })
      .catch(() => this.setData({ loadingHistory: false }));
  },
});
