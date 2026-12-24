const app = getApp();
const userApi = require('../../services/user');
const { resolveAvatar } = require('../../utils/image');

const MAX_NICKNAME = 20;
const MAX_CITY = 50;

Page({
  data: {
    nickname: '',
    city: '',
    email: '',
    avatarPreview: '',
    avatarUploading: false,
    saving: false,
    nicknameLen: 0,
    maxNickname: MAX_NICKNAME,
    maxCity: MAX_CITY,
  },

  onLoad() {
    this.loadProfile();
  },

  loadProfile() {
    userApi.getProfile()
      .then((res) => {
        const d = res.data || {};
        const nickname = d.nickname || '';
        this.setData({
          nickname,
          nicknameLen: nickname.length,
          city: d.city || '',
          email: d.email || '',
          avatarPreview: resolveAvatar(d.avatarUrl),
        });
      })
      .catch(() => {
        wx.showToast({ title: '获取资料失败', icon: 'none' });
      });
  },

  onChooseAvatar() {
    if (this.data.avatarUploading) return;
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        // 20MB 上限与后端一致
        if (file.size && file.size > 20 * 1024 * 1024) {
          wx.showToast({ title: '图片不能超过 20MB', icon: 'none' });
          return;
        }
        this.uploadAvatar(file.tempFilePath);
      },
    });
  },

  uploadAvatar(filePath) {
    this.setData({ avatarUploading: true });
    wx.showLoading({ title: '上传中...', mask: true });

    userApi.uploadAvatar(filePath)
      .then((data) => {
        // 上传成功后立刻写进资料，头像即时生效
        return userApi.updateProfile({ avatarUrl: data.url })
          .then((res) => {
            const url = (res.data && res.data.avatarUrl) || data.url;
            this.setData({ avatarPreview: resolveAvatar(url) });
            if (app.globalData.userInfo) {
              app.globalData.userInfo.avatarUrl = url;
            }
            wx.hideLoading();
            wx.showToast({ title: '头像已更新', icon: 'success' });
          });
      })
      .catch((err) => {
        wx.hideLoading();
        setTimeout(() => {
          wx.showToast({ title: (err && err.message) || '头像上传失败', icon: 'none', duration: 2500 });
        }, 120);
      })
      .then(() => {
        this.setData({ avatarUploading: false });
      });
  },

  onNicknameInput(e) {
    const v = e.detail.value;
    this.setData({ nickname: v, nicknameLen: v.length });
  },

  onCityInput(e) {
    this.setData({ city: e.detail.value });
  },

  onSave() {
    if (this.data.saving) return;

    const nickname = (this.data.nickname || '').trim();
    if (!nickname) {
      wx.showToast({ title: '昵称不能为空', icon: 'none' });
      return;
    }
    if (nickname.length > MAX_NICKNAME) {
      wx.showToast({ title: `昵称不能超过 ${MAX_NICKNAME} 个字`, icon: 'none' });
      return;
    }

    const city = (this.data.city || '').trim();
    if (city.length > MAX_CITY) {
      wx.showToast({ title: '城市名太长了', icon: 'none' });
      return;
    }

    const payload = { nickname, city };

    this.setData({ saving: true });
    userApi.updateProfile(payload)
      .then((res) => {
        const d = res.data || {};
        if (app.globalData.userInfo) {
          app.globalData.userInfo.nickname = d.nickname || nickname;
          app.globalData.userInfo.city = d.city != null ? d.city : city;
        }
        wx.showToast({ title: '保存成功', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 700);
      })
      .catch(() => {
        // request.js 已弹提示
      })
      .then(() => {
        this.setData({ saving: false });
      });
  },
});
