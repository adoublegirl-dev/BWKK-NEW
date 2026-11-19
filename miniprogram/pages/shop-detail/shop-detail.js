const shopApi = require('../../services/shop');
const paymentApi = require('../../services/payment');
const { resolveImages } = require('../../utils/image');

Page({
  data: {
    product: null,
    images: [],
    availablePoints: 0,
    loading: true,
    exchanging: false,
    canExchange: false,
    btnText: '加载中...',
    locationText: '',
    validText: '',
  },

  onLoad(options) {
    this.productId = options.id;
    if (!this.productId) {
      wx.showToast({ title: '商品不存在', icon: 'none' });
      return;
    }
    this.loadProduct();
    this.loadBalance();
  },

  formatDate(d) {
    if (!d) return '';
    const date = new Date(d);
    if (isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  loadProduct() {
    shopApi.getProductDetail(this.productId)
      .then((res) => {
        const p = res.data;
        if (!p) {
          this.setData({ loading: false });
          return;
        }
        const locationText = [p.province, p.city, p.district].filter(Boolean).join(' ');
        let validText = '';
        if (p.validFrom) {
          validText = `${this.formatDate(p.validFrom)} ~ ${this.formatDate(p.validUntil)}`;
        }
        this.setData({
          product: p,
          images: resolveImages(p.images),
          locationText,
          validText,
          loading: false,
        });
        this.updateExchangeState();
      })
      .catch(() => {
        this.setData({ loading: false });
        wx.showToast({ title: '加载失败', icon: 'none' });
      });
  },

  loadBalance() {
    paymentApi.getBalance()
      .then((res) => {
        const d = res.data || {};
        const available = d.availablePoints != null
          ? d.availablePoints
          : (d.totalPoints != null ? d.totalPoints - (d.frozenPoints || 0) : 0);
        this.setData({ availablePoints: available });
        this.updateExchangeState();
      })
      .catch(() => {});
  },

  updateExchangeState() {
    const p = this.data.product;
    if (!p) return;

    let btnText = '立即兑换';
    let canExchange = true;

    if (p.status !== 'active') {
      btnText = '已下架';
      canExchange = false;
    } else if (p.remainingCount != null && p.remainingCount <= 0) {
      btnText = '已售罄';
      canExchange = false;
    } else if (this.data.availablePoints < p.pointsPrice) {
      btnText = '积分不足';
      canExchange = false;
    }

    this.setData({ btnText, canExchange });
  },

  onPreviewImage(e) {
    const current = e.currentTarget.dataset.src;
    if (!current) return;
    wx.previewImage({ current, urls: this.data.images });
  },

  onExchange() {
    const p = this.data.product;
    if (!p || !this.data.canExchange || this.data.exchanging) return;

    wx.showModal({
      title: '确认兑换',
      content: `确定消耗 ${p.pointsPrice} 积分兑换「${p.name}」吗？`,
      confirmText: '确认兑换',
      confirmColor: '#1677FF',
      success: (res) => {
        if (!res.confirm) return;
        this.doExchange();
      },
    });
  },

  doExchange() {
    this.setData({ exchanging: true });
    wx.showLoading({ title: '兑换中...', mask: true });

    shopApi.exchangeProduct(this.productId)
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '兑换成功', icon: 'success' });
        this.loadBalance();
        this.loadProduct();
        setTimeout(() => {
          wx.redirectTo({ url: '/pages/my-exchanges/my-exchanges' });
        }, 1200);
      })
      .catch((err) => {
        wx.hideLoading();
        // request.js 已经弹过 toast，这里只兜底
        if (err && err.message === '未登录') return;
      })
      .then(() => {
        this.setData({ exchanging: false });
      });
  },

  onGoShop() {
    wx.switchTab({ url: '/pages/shop/shop' });
  },
});
