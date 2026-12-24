const userApi = require('../../services/user');

function maskEmail(email) {
  if (!email || email.indexOf('@') < 0) return email || '';
  const [name, domain] = email.split('@');
  const head = name.slice(0, Math.min(3, name.length));
  return `${head}***@${domain}`;
}

Page({
  data: {
    currentEmail: '',
    maskedEmail: '',
    role: '',
    canLoginMerchant: false,

    email: '',
    code: '',
    password: '',
    password2: '',

    sending: false,
    submitting: false,
    countdown: 0,
    loaded: false,
  },

  onLoad() {
    this.loadProfile();
  },

  onUnload() {
    if (this._timer) clearInterval(this._timer);
  },

  loadProfile() {
    userApi.getProfile()
      .then((res) => {
        const d = res.data || {};
        this.setData({
          currentEmail: d.email || '',
          maskedEmail: maskEmail(d.email || ''),
          role: d.role || '',
          canLoginMerchant: d.role === 'merchant',
          loaded: true,
        });
      })
      .catch(() => this.setData({ loaded: true }));
  },

  onEmailInput(e) { this.setData({ email: (e.detail.value || '').trim() }); },
  onCodeInput(e) { this.setData({ code: (e.detail.value || '').trim() }); },
  onPasswordInput(e) { this.setData({ password: e.detail.value }); },
  onPassword2Input(e) { this.setData({ password2: e.detail.value }); },

  onSendCode() {
    const email = this.data.email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      wx.showToast({ title: '请输入有效邮箱', icon: 'none' });
      return;
    }
    if (this.data.sending || this.data.countdown > 0) return;

    this.setData({ sending: true });
    userApi.sendEmailCode(email, 'bind')
      .then((res) => {
        // 后端把真实文案放在 data.message，顶层 message 是框架默认的 'success'
        const msg = (res && res.data && res.data.message) || '验证码已发送';
        wx.showToast({ title: msg, icon: 'success' });
        this.startCountdown(60);
      })
      .catch(() => {})
      .then(() => this.setData({ sending: false }));
  },

  startCountdown(seconds) {
    if (this._timer) clearInterval(this._timer);
    this.setData({ countdown: seconds });
    this._timer = setInterval(() => {
      const left = this.data.countdown - 1;
      if (left <= 0) {
        clearInterval(this._timer);
        this.setData({ countdown: 0 });
      } else {
        this.setData({ countdown: left });
      }
    }, 1000);
  },

  onSubmit() {
    if (this.data.submitting) return;

    const email = this.data.email;
    const code = this.data.code;
    const password = this.data.password;
    const password2 = this.data.password2;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      wx.showToast({ title: '请输入有效邮箱', icon: 'none' });
      return;
    }
    if (!code || code.length !== 6) {
      wx.showToast({ title: '请输入 6 位验证码', icon: 'none' });
      return;
    }
    if (!password || password.length < 8) {
      wx.showToast({ title: '密码至少 8 位', icon: 'none' });
      return;
    }
    if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      wx.showToast({ title: '密码需同时包含字母和数字', icon: 'none' });
      return;
    }
    if (password !== password2) {
      wx.showToast({ title: '两次输入的密码不一致', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });
    wx.showLoading({ title: '设置中...', mask: true });

    userApi.setCredentials({ email, code, password })
      .then((res) => {
        wx.hideLoading();
        wx.showToast({ title: '设置成功', icon: 'success' });
        const acc = (res.data && res.data.account) || {};
        this.setData({
          currentEmail: acc.email || email,
          maskedEmail: maskEmail(acc.email || email),
          code: '',
          password: '',
          password2: '',
        });
      })
      .catch((err) => {
        wx.hideLoading();
        // request.js 弹的错误提示会被 hideLoading 一并关掉，这里隔一拍重新弹
        const msg = (err && err.message) || '设置失败，请稍后重试';
        setTimeout(() => {
          wx.showToast({ title: msg, icon: 'none', duration: 2500 });
        }, 120);
      })
      .then(() => this.setData({ submitting: false }));
  },
});
