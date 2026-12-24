const shopApi = require('../../services/shop');

const TABS = [
  { key: 'unused', label: '未使用' },
  { key: 'used', label: '已使用' },
  { key: 'expired', label: '已过期' },
];

// 服务端状态：unused（未分配）/ assigned（已分配待核销）/ redeemed（已核销）/ expired（已过期）
// 对用户来说 assigned 与 unused 都是「未使用」
const STATUS_TEXT = {
  unused: '未使用',
  assigned: '未使用',
  redeemed: '已使用',
  expired: '已过期',
};

function isUsable(status) {
  return status === 'unused' || status === 'assigned';
}

Page({
  data: {
    tabs: TABS,
    currentTab: 'unused',
    list: [],
    page: 1,
    pageSize: 100,
    hasMore: false,
    loading: false,
    initialized: false,
  },

  onLoad(options) {
    if (options && options.status && ['unused', 'used', 'expired'].includes(options.status)) {
      this.setData({ currentTab: options.status });
    }
    this.loadList();
  },

  onShow() {
    if (this.data.initialized) this.loadList();
  },

  onPullDownRefresh() {
    this.loadList().then(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) this.loadMore();
  },

  formatDate(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },

  formatDateTime(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  formatVoucher(item) {
    const usable = isUsable(item.status);
    return {
      ...item,
      usable,
      batchName: (item.batch && item.batch.name) || '代金券',
      statusText: STATUS_TEXT[item.status] || item.status,
      validText: item.validUntil ? `有效期至 ${this.formatDate(item.validUntil)}` : '长期有效',
      redeemedText: item.redeemedAt ? `核销于 ${this.formatDateTime(item.redeemedAt)}` : '',
    };
  },

  /** 未使用 = 未分配 + 已分配待核销；已使用 = redeemed；已过期 = expired */
  applyFilter() {
    const all = this.allVouchers || [];
    const tab = this.data.currentTab;
    let list;
    if (tab === 'used') {
      list = all.filter((it) => it.status === 'redeemed');
    } else if (tab === 'expired') {
      list = all.filter((it) => it.status === 'expired');
    } else {
      list = all.filter((it) => it.usable);
    }
    this.setData({ list });
  },

  loadList() {
    const seq = (this.reqSeq || 0) + 1;
    this.reqSeq = seq;
    this.setData({ loading: true });
    // 不传 status：一次取回全部代金券，按状态在前端分组
    return shopApi.getMyVouchers({ page: 1, pageSize: this.data.pageSize })
      .then((res) => {
        if (seq !== this.reqSeq) return;
        const raw = Array.isArray(res.data) ? res.data : [];
        this.allVouchers = raw.map((it) => this.formatVoucher(it));
        this.setData({
          page: 1,
          hasMore: raw.length >= this.data.pageSize,
          loading: false,
          initialized: true,
        });
        this.applyFilter();
      })
      .catch(() => {
        if (seq !== this.reqSeq) return;
        this.setData({ loading: false, initialized: true });
      });
  },

  loadMore() {
    const seq = this.reqSeq || 0;
    const nextPage = this.data.page + 1;
    this.setData({ loading: true });
    shopApi.getMyVouchers({ page: nextPage, pageSize: this.data.pageSize })
      .then((res) => {
        if (seq !== (this.reqSeq || 0)) return;
        const raw = Array.isArray(res.data) ? res.data : [];
        this.allVouchers = (this.allVouchers || []).concat(raw.map((it) => this.formatVoucher(it)));
        this.setData({
          page: nextPage,
          hasMore: raw.length >= this.data.pageSize,
          loading: false,
        });
        this.applyFilter();
      })
      .catch(() => {
        if (seq !== (this.reqSeq || 0)) return;
        this.setData({ loading: false });
      });
  },

  onTabChange(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.currentTab) return;
    this.setData({ currentTab: key });
    this.applyFilter();
  },

  onCopyCode(e) {
    const code = e.currentTarget.dataset.code;
    if (!code) return;
    wx.setClipboardData({
      data: code,
      success: () => wx.showToast({ title: '兑换码已复制', icon: 'success' }),
    });
  },

  onGoShop() {
    wx.switchTab({ url: '/pages/shop/shop' });
  },
});
