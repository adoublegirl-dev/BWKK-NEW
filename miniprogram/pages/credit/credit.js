const userApi = require('../../services/user');

const TABS = [
  { key: 'poster', label: '发单信用' },
  { key: 'doer', label: '接单信用' },
];

const TYPE_LABEL = {
  poster: '发单信用',
  doer: '接单信用',
};

Page({
  data: {
    tabs: TABS,
    activeTab: 'poster',
    posterCredit: 100,
    doerCredit: 100,
    records: [],
    loading: false,
    initialized: false,
  },

  onLoad(options) {
    if (options && options.type === 'doer') {
      this.setData({ activeTab: 'doer' });
    }
  },

  onShow() {
    this.loadProfile();
    this.loadRecords();
  },

  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    if (!tab || tab === this.data.activeTab) return;
    this.setData({ activeTab: tab, records: [] });
    this.loadRecords();
  },

  // 获取真实信用分（0 也是有效分数，不能用 || 兜底成 100）
  loadProfile() {
    userApi.getProfile()
      .then((res) => {
        const profile = res.data || res || {};
        const poster = Number(profile.posterCredit);
        const doer = Number(profile.doerCredit);
        this.setData({
          posterCredit: profile.posterCredit !== null && profile.posterCredit !== undefined && !isNaN(poster) ? poster : 100,
          doerCredit: profile.doerCredit !== null && profile.doerCredit !== undefined && !isNaN(doer) ? doer : 100,
        });
      })
      .catch(() => {});
  },

  extractList(res) {
    if (Array.isArray(res.data)) return res.data;
    if (res.data && Array.isArray(res.data.list)) return res.data.list;
    return [];
  },

  formatTime(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  formatRecord(item) {
    const change = Number(item.change) || 0;
    return {
      ...item,
      reasonText: item.reason || '信用变更',
      typeLabel: TYPE_LABEL[item.type] || '信用记录',
      changeText: `${change > 0 ? '+' : ''}${change}`,
      changeClass: change > 0 ? 'up' : change < 0 ? 'down' : 'flat',
      afterText: item.afterScore !== null && item.afterScore !== undefined ? `变动后 ${item.afterScore}` : '',
      timeText: this.formatTime(item.createdAt),
    };
  },

  loadRecords() {
    const seq = (this.reqSeq || 0) + 1;
    this.reqSeq = seq;
    this.setData({ loading: true });
    userApi.getCreditRecords(this.data.activeTab)
      .then((res) => {
        if (seq !== this.reqSeq) return;
        const records = this.extractList(res).map((it) => this.formatRecord(it));
        this.setData({ records, loading: false, initialized: true });
      })
      .catch(() => {
        if (seq !== this.reqSeq) return;
        this.setData({ loading: false, initialized: true });
      });
  },
});
