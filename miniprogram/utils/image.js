/**
 * 图片地址处理
 * 后端可能返回相对路径（如 /uploads/xxx.jpg），小程序需要完整地址
 */

function getOrigin() {
  const app = getApp();
  const base = (app && app.globalData && app.globalData.baseUrl) || '';
  return base.replace(/\/api\/?$/, '');
}

/**
 * 单个图片地址补全
 * @param {string} url
 * @returns {string}
 */
function resolveImage(url) {
  if (!url) return '';
  if (/^https?:\/\//.test(url)) return url;
  const origin = getOrigin();
  if (!origin) return url;
  return origin + (url.startsWith('/') ? url : '/' + url);
}

/**
 * 图片数组补全
 * @param {Array<string>} list
 * @returns {Array<string>}
 */
function resolveImages(list) {
  if (!Array.isArray(list)) return [];
  return list.map((u) => resolveImage(u)).filter(Boolean);
}

const DEFAULT_AVATAR = '/assets/default-avatar.png';

/**
 * 头像地址处理
 * - http(s) 直接用
 * - /uploads/ 开头的相对路径补全域名
 * - data:image/svg+xml 后端生成的默认头像，小程序渲染不了，退回本地默认图
 * - 其他 data: 图片直接用
 * @param {string} url
 * @returns {string}
 */
function resolveAvatar(url) {
  if (!url) return DEFAULT_AVATAR;
  if (/^https?:\/\//.test(url)) return url;
  if (url.startsWith('data:image/svg+xml')) return DEFAULT_AVATAR;
  if (url.startsWith('data:image/')) return url;
  if (url.startsWith('/')) return resolveImage(url);
  return DEFAULT_AVATAR;
}

module.exports = { resolveImage, resolveImages, resolveAvatar, DEFAULT_AVATAR };
