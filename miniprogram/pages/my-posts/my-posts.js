const postApi = require('../../services/post');

const TABS = [
  { label: '进行中', value: 'active' },
  { label: '已完成', value: 'completed' },
  { label: '已超时', value: 'expired' },
];

const STATUS_TEXT = {
  active: '进行中',
  completed: '已完成',
  expired: '已超时',
  cancelled: '已取消',
};

const STATUS_CLASS = {
  active: 'tag-active',
  completed: 'tag-done',
  expired: 'tag-mute',
  cancelled: 'tag-mute',
};

Page({
  data: {
    tabs: TABS,
    currentTab: 'active',
    posts: [],
    loading: false,
    initialized: false,
  },

  onShow() {
    this.loadPosts();
  },

  onTabChange(e) {
    const value = e.currentTarget.dataset.value;
    if (!value || value === this.data.currentTab) return;
    this.setData({ currentTab: value, posts: [] });
    this.loadPosts();
  },

  formatTime(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  formatPost(item) {
    const orderCount = item.orderCount != null
      ? item.orderCount
      : (item._count && item._count.orders) || 0;
    const unread = Number(item.unreadSubmissions) || 0;
    return {
      ...item,
      title: item.title || '帮我看看',
      statusText: STATUS_TEXT[item.status] || item.status || '',
      statusClass: STATUS_CLASS[item.status] || 'tag-mute',
      orderCount,
      unreadText: unread > 0 ? `${unread} 条新接单` : '',
      rewardAmount: item.rewardAmount || 0,
      timeText: this.formatTime(item.createdAt),
    };
  },

  extractList(res) {
    if (Array.isArray(res.data)) return res.data;
    if (res.data && Array.isArray(res.data.list)) return res.data.list;
    return [];
  },

  loadPosts() {
    const seq = (this.reqSeq || 0) + 1;
    this.reqSeq = seq;
    this.setData({ loading: true });
    postApi.getMyPosts({ page: 1, pageSize: 20, status: this.data.currentTab })
      .then((res) => {
        if (seq !== this.reqSeq) return;
        const posts = this.extractList(res).map((it) => this.formatPost(it));
        this.setData({ posts, loading: false, initialized: true });
      })
      .catch(() => {
        if (seq !== this.reqSeq) return;
        this.setData({ loading: false, initialized: true });
      });
  },

  onGoDetail(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: '/pages/post-detail/post-detail?id=' + id });
  },
});
