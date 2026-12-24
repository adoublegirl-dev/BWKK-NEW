const paymentApi = require('../../services/payment');

const FILTERS = [
  { type: 'all', label: '全部' },
  { type: 'earn', label: '获取' },
  { type: 'spend', label: '消费' },
  { type: 'refund', label: '退回' },
];

// 入账类型显示 +；消费/冻结显示 −（服务端 amount 恒为正数，正负由 type 决定）
const INCOME_TYPES = ['earn', 'refund', 'compensate', 'unfreeze', 'recharge'];

const TYPE_LABEL = {
  freeze: '冻结积分',
  unfreeze: '解冻积分',
  earn: '获得积分',
  spend: '消费积分',
  refund: '退还积分',
  compensate: '补偿积分',
};

Page({
  data: {
    availablePoints: 0,
    frozenPoints: 0,
    totalPoints: 0,
    filters: FILTERS,
    currentFilter: 'all',
    transactions: [],
    page: 1,
    pageSize: 20,
    hasMore: false,
    loading: false,
    initialized: false,
  },

  onShow() {
    this.loadData();
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) this.loadMore();
  },

  onFilterChange(e) {
    const type = e.currentTarget.dataset.type;
    if (!type || type === this.data.currentFilter) return;
    this.setData({ currentFilter: type, transactions: [], page: 1, hasMore: false });
    this.loadTransactions();
  },

  loadData() {
    paymentApi.getBalance()
      .then((res) => {
        const d = res.data || {};
        const total = Number(d.totalPoints) || 0;
        const frozen = Number(d.frozenPoints) || 0;
        // 服务端直接给 availablePoints 时以其为准（0 也是有效值，不能回退成总积分）
        let available = d.availablePoints !== null && d.availablePoints !== undefined
          ? Number(d.availablePoints)
          : total - frozen;
        if (isNaN(available)) available = total - frozen;
        if (available < 0) available = 0;
        this.setData({
          totalPoints: total,
          frozenPoints: frozen,
          availablePoints: available,
        });
      })
      .catch(() => {});
    this.loadTransactions();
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

  formatTransaction(item) {
    const amount = Number(item.amount) || 0;
    const income = INCOME_TYPES.indexOf(item.type) > -1;
    return {
      ...item,
      income,
      amountText: `${income ? '+' : '−'}${Math.abs(amount)}`,
      typeLabel: TYPE_LABEL[item.type] || '积分变动',
      title: item.description || item.postTitle || TYPE_LABEL[item.type] || '积分变动',
      timeText: this.formatTime(item.createdAt),
      balanceText: item.afterBalance !== null && item.afterBalance !== undefined ? `余额 ${item.afterBalance}` : '',
    };
  },

  buildParams(page) {
    const params = { page, pageSize: this.data.pageSize };
    if (this.data.currentFilter !== 'all') params.type = this.data.currentFilter;
    return params;
  },

  loadTransactions() {
    const seq = (this.reqSeq || 0) + 1;
    this.reqSeq = seq;
    this.setData({ loading: true });
    paymentApi.getTransactions(this.buildParams(1))
      .then((res) => {
        if (seq !== this.reqSeq) return;
        const list = this.extractList(res).map((it) => this.formatTransaction(it));
        this.setData({
          transactions: list,
          page: 1,
          hasMore: list.length >= this.data.pageSize,
          loading: false,
          initialized: true,
        });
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
    paymentApi.getTransactions(this.buildParams(nextPage))
      .then((res) => {
        if (seq !== (this.reqSeq || 0)) return;
        const list = this.extractList(res).map((it) => this.formatTransaction(it));
        this.setData({
          transactions: this.data.transactions.concat(list),
          page: nextPage,
          hasMore: list.length >= this.data.pageSize,
          loading: false,
        });
      })
      .catch(() => {
        if (seq !== (this.reqSeq || 0)) return;
        this.setData({ loading: false });
      });
  },
});
