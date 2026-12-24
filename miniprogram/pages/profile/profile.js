const app = getApp();
const userApi = require('../../services/user');
const paymentApi = require('../../services/payment');
const { resolveAvatar } = require('../../utils/image');

Page({
  data: { userInfo: {}, avatarSrc: '', availablePoints: 0, frozenPoints: 0, posterCredit: 100, doerCredit: 100, creditStatus: 'normal', frozenUntil: '' },

  onShow() {
    this.getTabBar?.()?.sync?.(this.route);
    this.loadProfile();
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
