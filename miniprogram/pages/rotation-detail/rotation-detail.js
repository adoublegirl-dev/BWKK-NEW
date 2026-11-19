const app = getApp();
const { resolveImage } = require('../../utils/image');

Page({
  data: {
    id: '',
    title: '商家推广',
    description: '',
    cover: '',
  },

  onLoad(options) {
    const ad = (app.globalData && app.globalData.currentAd) || null;

    if (ad && (!options.id || ad.id === options.id)) {
      this.setData({
        id: ad.id,
        title: ad.title || '商家推广',
        description: ad.description || '',
        cover: resolveImage(ad.imageUrl),
      });
      // 用完清掉，避免下次进来显示上一条
      app.globalData.currentAd = null;
      return;
    }

    // 兜底：直接带参数进入
    this.setData({
      id: options.id || '',
      title: options.title ? decodeURIComponent(options.title) : '商家推广',
      description: options.description ? decodeURIComponent(options.description) : '',
      cover: options.imageUrl ? resolveImage(decodeURIComponent(options.imageUrl)) : '',
    });
  },

  onPreview() {
    if (!this.data.cover) return;
    wx.previewImage({ urls: [this.data.cover], current: this.data.cover });
  },

  onGoHome() {
    wx.switchTab({ url: '/pages/index/index' });
  },
});
