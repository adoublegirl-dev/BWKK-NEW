/**
 * 用户相关 API
 */
const { get, put, post } = require('../utils/request');

const userApi = {
  /**
   * 获取个人信息
   */
  getProfile: () => get('/users/profile'),

  /**
   * 获取信用记录
   * @param {string} type - 'poster' | 'doer'
   */
  getCreditRecords: (type) => get('/users/credit', { type }),

  /**
   * 更新个人信息
   * @param {Object} data - { nickname, avatarUrl, city, bio }
   */
  updateProfile: (data) => put('/users/profile', data),

  /**
   * 发送邮箱验证码
   * @param {string} email
   * @param {string} type - login | bind | register
   */
  sendEmailCode: (email, type) => post('/auth/send-email-code', { email, type: type || 'bind' }, { needAuth: false }),

  /**
   * 为当前账号设置后台登录凭据（邮箱 + 密码）
   * @param {Object} data - { email, code, password }
   */
  setCredentials: (data) => post('/auth/set-credentials', data),

  /**
   * 上传图片到服务器，返回 { url }
   * @param {string} filePath - 本地临时文件路径
   * @returns {Promise<{url: string}>}
   */
  uploadImage: (filePath) => {
    const app = getApp();
    const doUpload = () => new Promise((resolve, reject) => {
      wx.uploadFile({
        url: app.globalData.baseUrl + '/upload/image',
        filePath,
        name: 'image',
        header: {
          Authorization: 'Bearer ' + app.globalData.token,
        },
        success: (res) => {
          let body = null;
          try {
            body = JSON.parse(res.data);
          } catch (e) {
            reject(new Error('上传返回格式异常'));
            return;
          }
          if (body && body.code === 200 && body.data && body.data.url) {
            resolve(body.data);
          } else {
            reject(new Error((body && body.message) || '图片上传失败'));
          }
        },
        fail: (err) => reject(new Error((err && err.errMsg) || '图片上传失败')),
      });
    });

    if (!app.globalData.token) {
      return app.login().then(doUpload);
    }
    return doUpload();
  },

  /**
   * 上传头像（与 uploadImage 同一接口，语义化别名）
   * @param {string} filePath - 本地临时文件路径
   * @returns {Promise<{url: string}>}
   */
  uploadAvatar: (filePath) => userApi.uploadImage(filePath),
};

module.exports = userApi;
