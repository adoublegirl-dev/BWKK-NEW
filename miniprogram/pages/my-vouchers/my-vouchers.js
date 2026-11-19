const shopApi = require('../../services/shop');

const TABS = [
  { key: 'unused', label: '未使用' },
  { key: 'used', label: '已使用' },
  { key: 'expired', label: '已过期' },
];

const STATUS_TEXT = {
  unused: '可使用',
  used: '已使用',
  expired: '已过期',
};

Page({
  data: {
    tabs: TABS,
    currentTab: 'unused',
    list: [],
    page: 1,
    pageSize: 20,
    hasMore: true,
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
    this.setData({ page: 1, hasMore: true });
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

  formatVoucher(item) {
    return {
      ...item,
      batchName: (item.batch && item.batch.name) || '代金券',
      statusText: STATUS_TEXT[item.status] || item.status,
      validText: item.validUntil ? `有效期至 ${this.formatDate(item.validUntil)}` : '长期有效',
      redeemedText: item.redeemedAt ? `核销于 ${this.formatDate(item.redeemedAt)}` : '',
    };
  },

  loadList() {
    this.setData({ loading: true });
    return shopApi.getMyVouchers({
      page: 1,
      pageSize: this.data.pageSize,
      status: this.data.currentTab,
    })
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : [];
        const list = raw.map((it) => this.formatVoucher(it));
        this.setData({
          list,
          page: 1,
          hasMore: list.length >= this.data.pageSize,
          loading: false,
          initialized: true,
        });
      })
      .catch(() => this.setData({ loading: false, initialized: true }));
  },

  loadMore() {
    const nextPage = this.data.page + 1;
    this.setData({ loading: true });
    shopApi.getMyVouchers({
      page: nextPage,
      pageSize: this.data.pageSize,
      status: this.data.currentTab,
    })
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : [];
        const list = raw.map((it) => this.formatVoucher(it));
        this.setData({
          list: this.data.list.concat(list),
          page: nextPage,
          hasMore: list.length >= this.data.pageSize,
          loading: false,
        });
      })
      .catch(() => this.setData({ loading: false }));
  },

  onTabChange(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.currentTab) return;
    this.setData({ currentTab: key, list: [], page: 1, hasMore: true, initialized: false });
    this.loadList();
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
