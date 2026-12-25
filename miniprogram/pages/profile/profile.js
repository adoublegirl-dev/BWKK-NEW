const app = getApp();
const userApi = require('../../services/user');
const paymentApi = require('../../services/payment');
const postApi = require('../../services/post');
const orderApi = require('../../services/order');
const { resolveAvatar } = require('../../utils/image');

Page({
  data: { userInfo: {}, avatarSrc: '', availablePoints: 0, frozenPoints: 0, posterCredit: 100, doerCredit: 100, creditStatus: 'normal', frozenUntil: '', postBadge: 0, orderBadge: 0 },

  onShow() {
    this.getTabBar?.()?.sync?.(this.route);
    this.loadProfile();
    this.loadBadges();
  },

  loadBadges() {
    Promise.all([
      postApi.getBadges().catch(() => ({ data: {} })),
      orderApi.getBadges().catch(() => ({ data: {} })),
    ]).then(([postRes, orderRes]) => {
      const postData = (postRes && postRes.data) || {};
      const orderData = (orderRes && orderRes.data) || {};
      const orderResult = orderData.resultCount != null
        ? orderData.resultCount
        : (orderData.newSelectedCount != null ? orderData.newSelectedCount : 0);
      this.setData({
        postBadge: Number(postData.unreadSubmissions) || 0,
        orderBadge: Number(orderResult) || 0,
      });
    });
  },

  loadProfile() {
    userApi.getProfile().then((res) => {
      const d = res.data || {};
      this.setData({
        userInfo: d,
        avatarSrc: resolveAvatar(d.avatarUrl),
        posterCredit: d.posterCredit != null ? d.posterCredit : 100,
        doerCredit: d.doerCredit != null ? d.doerCredit : 100,
        creditStatus: d.creditStatus || 'normal',
        frozenUntil: d.frozenUntil || '',
      });
    }).catch(() => {});
    paymentApi.getBalance().then((res) => {
      this.setData({ availablePoints: res.data?.availablePoints || 0, frozenPoints: res.data?.frozenPoints || 0 });
    }).catch(() => {});
  },

  onGoPoints() { wx.navigateTo({ url: '/pages/points/points' }); },
  onGoCredit() { wx.navigateTo({ url: '/pages/credit/credit' }); },
  onGoMyPosts() { wx.navigateTo({ url: '/pages/my-posts/my-posts' }); },
  onGoMyOrders() { wx.switchTab({ url: '/pages/my-orders/my-orders' }); },
  onGoMyExchanges() { wx.navigateTo({ url: '/pages/my-exchanges/my-exchanges' }); },
  onGoMyVouchers() { wx.navigateTo({ url: '/pages/my-vouchers/my-vouchers' }); },
  onGoEdit() { wx.navigateTo({ url: '/pages/profile-edit/profile-edit' }); },
  onGoMerchant() { wx.navigateTo({ url: '/pages/merchant-home/merchant-home' }); }
});
