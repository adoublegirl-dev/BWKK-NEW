const orderApi = require('../../services/order');
const { post } = require('../../utils/request');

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

const STATUS_CLASS = {
  accepted: 'tag-todo',
  submitted: 'tag-wait',
  selected: 'tag-done',
  rejected: 'tag-mute',
  expired: 'tag-mute',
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
    initialized: false,
  },

  onShow() {
    this.getTabBar?.()?.sync?.(this.route);
    this.loadOrders();
    this.getTabBar?.()?.refreshBadges?.();
  },

  onTabChange(e) {
    const value = e.currentTarget.dataset.value;
    if (!value || value === this.data.currentTab) return;
    this.setData({ currentTab: value, orders: [] });
    this.loadOrders();
  },

  loadOrders() {
    const seq = (this.reqSeq || 0) + 1;
    this.reqSeq = seq;
    this.setData({ loading: true });
    orderApi.getMyOrders({ page: 1, pageSize: 20, status: this.data.currentTab })
      .then((res) => {
        if (seq !== this.reqSeq) return;
        const raw = Array.isArray(res.data) ? res.data : [];
        const orders = raw.map((o) => {
          const p = o.post || {};
          return {
            ...o,
            postId: p.id || o.postId || '',
            postTitle: p.title || '帮我看看',
            rewardAmount: p.rewardAmount || 0,
            locationName: p.locationName || '',
            statusText: STATUS_TEXT[o.status] || o.status,
            statusClass: STATUS_CLASS[o.status] || 'tag-mute',
            dotClass: o.dotColor ? `dot-${o.dotColor}` : '',
            timeText: formatTime(o.createdAt),
          };
        });
        this.setData({ orders, loading: false, initialized: true });
      })
      .catch(() => {
        if (seq !== this.reqSeq) return;
        this.setData({ loading: false, initialized: true });
      });
  },

  onGoDetail(e) {
    const { postid, orderid, dot } = e.currentTarget.dataset;
    if (!postid) {
      wx.showToast({ title: '帖子信息缺失', icon: 'none' });
      return;
    }
    // 已选中未查看的订单：进入详情前标记为已查看（失败静默）
    if (orderid && dot === 'green') {
      post(`/orders/${orderid}/view`).then(() => this.getTabBar?.()?.refreshBadges?.()).catch(() => {});
    }
    wx.navigateTo({ url: '/pages/post-detail/post-detail?id=' + postid });
  },

  onGoSubmit(e) {
    const { orderid, postid } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/submit-task/submit-task?orderId=${orderid}&postId=${postid || ''}`,
    });
  },
});
