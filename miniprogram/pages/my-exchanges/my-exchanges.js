const shopApi = require('../../services/shop');
const { resolveImage } = require('../../utils/image');

const STATUS_TEXT = {
  valid: '有效',
  used: '已使用',
  expired: '已过期',
  refunded: '已退回',
};

Page({
  data: {
    list: [],
    page: 1,
    pageSize: 20,
    hasMore: true,
    loading: false,
    initialized: false,
  },

  onLoad() {
    this.loadList();
  },

  onPullDownRefresh() {
    this.setData({ page: 1, hasMore: true });
    this.loadList().then(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) this.loadMore();
  },

  formatRecord(item) {
    const isVoucher = item.type === 'voucher';
    let expireText = '';
    if (item.validUntil) {
      const d = new Date(item.validUntil);
      if (!isNaN(d.getTime())) {
        expireText = `有效期至 ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      }
    }
    return {
      ...item,
      isVoucher,
      cover: resolveImage(item.productImage || ''),
      name: item.productName || (isVoucher ? `代金券 ${item.faceValue || ''} 积分` : '兑换商品'),
      statusText: STATUS_TEXT[item.status] || item.status,
      statusClass: item.status === 'valid' ? 'status-valid'
        : item.status === 'used' ? 'status-used'
          : 'status-invalid',
      expireText,
      timeText: this.formatDateTime(item.createdAt),
    };
  },

  formatDateTime(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  loadList() {
    this.setData({ loading: true });
    return shopApi.getExchangeRecords({ page: 1, pageSize: this.data.pageSize })
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : [];
        const list = raw.map((it) => this.formatRecord(it));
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
    shopApi.getExchangeRecords({ page: nextPage, pageSize: this.data.pageSize })
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : [];
        const list = raw.map((it) => this.formatRecord(it));
        this.setData({
          list: this.data.list.concat(list),
          page: nextPage,
          hasMore: list.length >= this.data.pageSize,
          loading: false,
        });
      })
      .catch(() => this.setData({ loading: false }));
  },

  onGoVouchers() {
    wx.navigateTo({ url: '/pages/my-vouchers/my-vouchers' });
  },

  onGoShop() {
    wx.switchTab({ url: '/pages/shop/shop' });
  },
});
