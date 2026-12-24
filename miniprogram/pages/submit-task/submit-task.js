const orderApi = require('../../services/order');
const postApi = require('../../services/post');
const userApi = require('../../services/user');

Page({
  data: {
    orderId: '',
    postId: '',
    post: null,
    images: [],
    description: '',
    submitting: false,
    uploading: false,
    uploadText: '',
  },

  onLoad(options) {
    const { orderId, postId } = options;
    this.setData({ orderId: orderId || '', postId: postId || '' });
    if (postId) this.loadPost(postId, !orderId);
  },

  /**
   * 加载原帖信息
   * @param {string} postId
   * @param {boolean} resolveOrder 是否要顺带解析出自己在这条帖子上的订单号
   */
  loadPost(postId, resolveOrder) {
    postApi.getDetail(postId)
      .then((res) => {
        const post = res.data || null;
        const patch = { post };

        if (resolveOrder && post) {
          // 兜底：上游只传了帖子 id，就从详情里的 orders 找自己的那条
          const rawApp = getApp();
          const myId = rawApp.globalData.userId
            || (rawApp.globalData.userInfo && rawApp.globalData.userInfo.id)
            || '';
          const mine = (post.orders || []).find((o) => o.userId === myId);
          if (mine) patch.orderId = mine.id;
        }

        this.setData(patch);
      })
      .catch(() => {});
  },

  onChooseImage() {
    if(this.data.submitting)return;
    const remaining = 5 - this.data.images.length;
    if (remaining <= 0) {
      wx.showToast({ title: '最多 5 张图片', icon: 'none' });
      return;
    }
    wx.chooseMedia({
      count: remaining,
      mediaType: ['image'],
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const picked = (res.tempFiles || []).map((f) => f.tempFilePath);
        this.setData({ images: this.data.images.concat(picked).slice(0, 5) });
      },
    });
  },

  onRemoveImage(e) {
    if (this.data.submitting) return;
    const idx = e.currentTarget.dataset.index;
    const images = this.data.images.slice();
    images.splice(idx, 1);
    this.setData({ images });
  },

  previewImage(e) {
    const { urls, current } = e.currentTarget.dataset;
    if (!urls || !urls.length) return;
    wx.previewImage({ current, urls });
  },

  onDescInput(e) {
    this.setData({ description: e.detail.value });
  },

  onSubmit() {
    const { images, description, orderId } = this.data;

    if (!orderId) {
      wx.showToast({ title: '订单信息缺失', icon: 'none' });
      return;
    }
    if (images.length === 0) {
      wx.showToast({ title: '请上传至少一张图片', icon: 'none' });
      return;
    }
    if (!(description || '').trim()) {
      wx.showToast({ title: '请填写描述', icon: 'none' });
      return;
    }
    if (description.length > 100) {
      wx.showToast({ title: '描述不能超过 100 字', icon: 'none' });
      return;
    }
    if (this.data.submitting) return;

    this.setData({ submitting:true,uploading:true });

    // 逐张上传拿到服务器地址，再按后端要求拼成 JSON 字符串提交
    let done = 0;
    const total = images.length;
    this.setData({ uploadText: `上传图片 0/${total}` });
    wx.showLoading({ title: `上传图片 0/${total}`, mask: true });

    const upload = async () => {
      const urls=[];
      for(const localPath of images){
      const r=await userApi.uploadImage(localPath);
      done += 1;
      wx.showLoading({ title: `上传图片 ${done}/${total}`, mask: true });
      this.setData({ uploadText: `上传图片 ${done}/${total}` });
      urls.push(r.url);
      }
      return urls;
    };

    upload()
      .then((urls) => {
        wx.showLoading({ title: '提交中...', mask: true });
        // 后端对 images 做 JSON.parse，必须传字符串而不是数组
        return orderApi.submitTask(orderId, {
          images: JSON.stringify(urls),
          description: description.trim(),
        });
      })
      .then(() => {
        wx.hideLoading();
        wx.showToast({ title: '提交成功', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 1200);
      })
      .catch((err) => {
        wx.hideLoading();
        this.setData({ submitting: false, uploading:false, uploadText: '' });
        if (err && err.message && err.message !== '未登录') {
          setTimeout(() => {
            wx.showToast({ title: err.message, icon: 'none', duration: 2500 });
          }, 120);
        }
      });
  },
});
