const shopApi = require('../../services/shop');
const { resolveImage } = require('../../utils/image');

const SORT_OPTIONS = [
  { label: '最新', value: 'latest' },
  { label: '最热', value: 'popular' },
  { label: '积分↑', value: 'points_asc' },
  { label: '积分↓', value: 'points_desc' },
];

Page({
  data: {
    keyword: '',
    searchInput: '',
    categories: [],
    currentCategory: '',
    currentSort: 'latest',
    sortOptions: SORT_OPTIONS,
    viewMode: 'grid',
    products: [],
    page: 1,
    pageSize: 10,
    hasMore: true,
    loading: false,
    initialized: false,
  },

  onShow() {
    this.getTabBar?.()?.sync?.(this.route);
  },

  onLoad() {
    this.loadCategories();
    this.loadProducts();
  },

  onPullDownRefresh() {
    this.setData({ page: 1, hasMore: true });
    this.loadProducts().then(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) this.loadMore();
  },

  /** 分类树展平，取一级和二级，便于横向滑动选择 */
  loadCategories() {
    shopApi.getCategories()
      .then((res) => {
        const tree = Array.isArray(res.data) ? res.data : [];
        const flat = [];
        tree.forEach((cat) => {
          flat.push({ id: cat.id, name: cat.name, level: 1 });
          (cat.children || []).forEach((child) => {
            flat.push({ id: child.id, name: child.name, level: 2 });
          });
        });
        this.setData({ categories: flat });
      })
      .catch(() => {});
  },

  formatProduct(item) {
    const images = Array.isArray(item.images) ? item.images : [];
    const remaining = item.remainingCount == null ? 0 : item.remainingCount;
    return {
      ...item,
      cover: resolveImage(images[0] || ''),
      stockText: remaining > 0 ? `剩余 ${remaining}` : '已兑完',
      soldOut: remaining <= 0,
    };
  },

  buildParams(page) {
    const params = {
      page,
      pageSize: this.data.pageSize,
      sort: this.data.currentSort,
    };
    if (this.data.keyword) params.keyword = this.data.keyword;
    if (this.data.currentCategory) params.categoryId = this.data.currentCategory;
    return params;
  },

  loadProducts() {
    const seq = (this.reqSeq || 0) + 1;
    this.reqSeq = seq;
    this.setData({ loading: true });
    return shopApi.getProducts(this.buildParams(1))
      .then((res) => {
        if (seq !== this.reqSeq) return;
        const list = (Array.isArray(res.data) ? res.data : []).map((it) => this.formatProduct(it));
        this.setData({
          products: list,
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
    shopApi.getProducts(this.buildParams(nextPage))
      .then((res) => {
        if (seq !== (this.reqSeq || 0)) return;
        const list = (Array.isArray(res.data) ? res.data : []).map((it) => this.formatProduct(it));
        this.setData({
          products: this.data.products.concat(list),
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

  onSearchInput(e) {
    this.setData({ searchInput: e.detail.value });
  },

  onSearchConfirm() {
    const keyword = (this.data.searchInput || '').trim();
    this.setData({ keyword, searchInput: keyword, page: 1 });
    this.loadProducts();
  },

  onClearSearch() {
    this.setData({ keyword: '', searchInput: '', page: 1 });
    this.loadProducts();
  },

  onSortChange(e) {
    const sort = e.currentTarget.dataset.sort;
    if (sort === this.data.currentSort) return;
    this.setData({ currentSort: sort, page: 1 });
    this.loadProducts();
  },

  onCategoryChange(e) {
    const id = e.currentTarget.dataset.id || '';
    if (id === this.data.currentCategory) return;
    this.setData({ currentCategory: id, page: 1 });
    this.loadProducts();
  },

  onToggleView() {
    this.setData({ viewMode: this.data.viewMode === 'grid' ? 'list' : 'grid' });
  },

  onGoDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/shop-detail/shop-detail?id=${id}` });
  },
});
