/**
 * 内容安全服务
 * 接入腾讯云内容安全API（TMS文本 + IMS图片）
 * 
 * 集成点：
 * - post.service.js: 发帖标题+描述+位置
 * - merchant.service.js: 商家发帖 + 商家资料
 * - order.service.js: 提交任务描述+图片
 * - user.controller.js: 用户昵称+简介
 * - upload.js: 头像/提交图上传
 */
const tencentcloud = require('tencentcloud-sdk-nodejs');
const config = require('../config');

const tmsConfig = config.tms;

// 客户端缓存
let textClient = null;
let imageClient = null;

// 违规标签中文映射
const LABEL_MAP = {
  'Normal': '正常',
  'Porn': '色情',
  'Abuse': '谩骂',
  'Ad': '广告',
  'Illegal': '违法',
  'Terror': '暴恐',
  'Polity': '时政',
  'Sexy': '性感',
  'Spam': '垃圾信息',
  'Teenager': '未成年人不良信息',
};

function getTextClient() {
  if (!tmsConfig.secretId || !tmsConfig.secretKey) {
    console.warn('[ContentSecurity] 腾讯云内容安全密钥未配置，内容审核功能已跳过');
    return null;
  }

  if (!textClient) {
    const TmsClient = tencentcloud.tms.v20201229.Client;
    textClient = new TmsClient({
      credential: {
        secretId: tmsConfig.secretId,
        secretKey: tmsConfig.secretKey,
      },
      region: 'ap-guangzhou',
      profile: {
        httpProfile: { endpoint: 'tms.tencentcloudapi.com' },
      },
    });
  }

  return textClient;
}

function getImageClient() {
  if (!tmsConfig.secretId || !tmsConfig.secretKey) {
    return null;
  }

  if (!imageClient) {
    const ImsClient = tencentcloud.ims.v20201229.Client;
    imageClient = new ImsClient({
      credential: {
        secretId: tmsConfig.secretId,
        secretKey: tmsConfig.secretKey,
      },
      region: 'ap-guangzhou',
      profile: {
        httpProfile: { endpoint: 'ims.tencentcloudapi.com' },
      },
    });
  }

  return imageClient;
}

/**
 * 文本内容审核
 * @param {string} text - 待审核文本
 * @param {object} options - 可选参数 { userId, dataId }
 * @returns {{ pass: boolean, label?: string, labelZh?: string, reason?: string, keywords?: string[], score?: number, needReview?: boolean }}
 */
const moderateText = async (text, options = {}) => {
  const client = getTextClient();

  // 如果未配置密钥，默认通过（开发环境）
  if (!client) {
    return { pass: true };
  }

  if (!text || !text.trim()) {
    return { pass: true };
  }

  try {
    const params = {
      Content: Buffer.from(text).toString('base64'),
      BizType: tmsConfig.textBizType || undefined,
      Type: 'TEXT',
      SourceLanguage: 'zh',
    };

    if (options.userId) {
      params.User = { UserId: String(options.userId) };
    }
    if (options.dataId) {
      params.DataId = options.dataId;
    }

    const result = await client.TextModeration(params);

    const suggestion = result.Suggestion;
    const label = result.Label;
    const labelZh = LABEL_MAP[label] || label;

    if (suggestion === 'Block') {
      console.warn(`[ContentSecurity] 文本拦截: label=${label}(${labelZh}), score=${result.Score}, keywords=${JSON.stringify(result.Keywords)}`);
      return {
        pass: false,
        label,
        labelZh,
        reason: `内容包含${labelZh}信息，请修改后重试`,
        keywords: result.Keywords,
        score: result.Score,
      };
    }

    if (suggestion === 'Review') {
      console.info(`[ContentSecurity] 文本待审: label=${label}(${labelZh}), score=${result.Score}`);
      return {
        pass: true,
        label,
        labelZh,
        reason: '内容待人工审核',
        needReview: true,
        score: result.Score,
      };
    }

    return { pass: true };
  } catch (error) {
    console.error('[ContentSecurity] 文本审核异常:', error.message);
    // 审核接口异常时默认通过（不阻塞业务）
    return { pass: true, label: 'error', reason: '审核服务暂时不可用' };
  }
};

/**
 * 图片内容审核
 * @param {string} imageUrl - 图片URL（公网可访问）或本地路径（/uploads/...）
 * @param {object} options - 可选参数 { userId, dataId }
 * @returns {{ pass: boolean, label?: string, labelZh?: string, reason?: string, score?: number, needReview?: boolean }}
 */
const moderateImage = async (imageUrl, options = {}) => {
  const client = getImageClient();

  if (!client) {
    return { pass: true };
  }

  if (!imageUrl) {
    return { pass: true };
  }

  try {
    const params = {
      BizType: tmsConfig.imageBizType || undefined,
      Type: 'IMAGE',
    };

    // 优先使用 FileContent（base64），因为腾讯云无法下载我们服务器的图片
    if (options.fileBase64) {
      params.FileContent = options.fileBase64;
    } else {
      // 构建完整URL（本地路径转公网URL）
      let fullUrl = imageUrl;
      if (imageUrl.startsWith('/uploads/')) {
        fullUrl = `https://bwkk.zhaguzhagu.com${imageUrl}`;
      }
      params.FileUrl = fullUrl;
    }

    if (options.userId) {
      params.User = { UserId: String(options.userId) };
    }
    if (options.dataId) {
      params.DataId = options.dataId;
    }

    const result = await client.ImageModeration(params);

    const suggestion = result.Suggestion;
    const label = result.Label;
    const labelZh = LABEL_MAP[label] || label;

    if (suggestion === 'Block') {
      console.warn(`[ContentSecurity] 图片拦截: label=${label}(${labelZh}), score=${result.Score}`);
      return {
        pass: false,
        label,
        labelZh,
        reason: `图片包含${labelZh}内容，请更换后重试`,
        score: result.Score,
      };
    }

    if (suggestion === 'Review') {
      console.info(`[ContentSecurity] 图片待审: label=${label}(${labelZh}), score=${result.Score}`);
      return {
        pass: true,
        label,
        labelZh,
        reason: '图片待人工审核',
        needReview: true,
        score: result.Score,
      };
    }

    return { pass: true };
  } catch (error) {
    console.error('[ContentSecurity] 图片审核异常:', error.message);
    // 审核接口异常时默认通过（不阻塞业务）
    return { pass: true, label: 'error', reason: '审核服务暂时不可用' };
  }
};

/**
 * 批量文本审核
 * @param {string[]} texts - 文本数组
 * @returns {{ results: Array<{ pass: boolean, index: number, label?: string }> }}
 */
const moderateTexts = async (texts) => {
  const results = await Promise.all(
    texts.map(async (text, index) => {
      const result = await moderateText(text);
      return { ...result, index };
    })
  );

  return { results };
};

/**
 * 批量图片审核
 * @param {string[]} imageUrls - 图片URL数组
 * @returns {{ results: Array<{ pass: boolean, index: number, label?: string }> }}
 */
const moderateImages = async (imageUrls) => {
  const results = await Promise.all(
    imageUrls.map(async (url, index) => {
      const result = await moderateImage(url);
      return { ...result, index };
    })
  );

  return { results };
};

module.exports = {
  moderateText,
  moderateImage,
  moderateTexts,
  moderateImages,
};
