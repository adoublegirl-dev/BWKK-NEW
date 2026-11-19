const orderApi = require('../../services/order');

// 后端订单状态：accepted | submitted | selected | rejected | expired
const TABS = [
  { label: '全部', value: 'all' },
  { label: '待提交', value: 'accepted' },
  { label: '待确认', value: 'submitted' },
  { label: '已选中', value: 'selected' },
  { label: '未成功', value: 'rejected' },
];

const STATUS_TEXT = {
  accepted: '待提交',
  submitted: '待确认',
  selected: '已选中',
  rejected: '未选中',
  expired: '已失效',
};

function formatTime(v) {
  if (!v) return '';
  const d = new Date(v);
  if (isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

Page({
  data: {
    tabs: TABS,
    currentTab: 'all',
    orders: [],
    loading: false,
  },

  onShow() {
    this.loadOrders();
  },

  onTabChange(e) {
    const value = e.currentTarget.dataset.value;
    if (value === this.data.currentTab) return;
    this.setData({ currentTab: value, orders: [] });
    this.loadOrders();
  },

  loadOrders() {
    this.setData({ loading: true });
    orderApi.getMyOrders({ page: 1, pageSize: 20, status: this.data.currentTab })
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : [];
        const orders = raw.map((o) => {
          const p = o.post || {};
          return {
            ...o,
            postId: p.id || '',
            postTitle: p.title || '帮我看看',
            rewardAmount: p.rewardAmount || 0,
            locationName: p.locationName || '',
            statusText: STATUS_TEXT[o.status] || o.status,
            timeText: formatTime(o.createdAt),
          };
        });
        this.setData({ orders, loading: false });
      })
      .catch(() => this.setData({ loading: false }));
  },

  onGoDetail(e) {
    const postId = e.currentTarget.dataset.postid;
    if (!postId) {
      wx.showToast({ title: '帖子信息缺失', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/post-detail/post-detail?id=' + postId });
  },

  onGoSubmit(e) {
    const { orderid, postid } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/submit-task/submit-task?orderId=${orderid}&postId=${postid || ''}`,
    });
  },
});
