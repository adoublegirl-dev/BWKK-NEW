const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { authMiddleware } = require('../middleware/auth');
const contentSecurity = require('../services/content-security.service');

/**
 * 上传认证中间件 - 兼容用户JWT和商家JWT
 * 优先验证用户JWT，失败后尝试商家JWT
 */
const uploadAuth = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, '未提供认证令牌'));
    }

    const token = authHeader.substring(7);

    // 尝试用户 JWT
    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      if (decoded.userId !== undefined) {
        req.user = {
          id: decoded.userId,
          loginType: decoded.loginType,
          openid: decoded.openid || null,
          email: decoded.email || null,
          phone: decoded.phone || null,
        };
        return next();
      }
    } catch (_) { /* 不是用户JWT，继续尝试商家JWT */ }

    // 尝试商家 JWT
    try {
      const decoded = jwt.verify(token, config.merchant.jwtSecret);
      if (decoded.merchantId !== undefined) {
        req.user = {
          id: decoded.merchantId,
          role: 'merchant',
          merchantId: decoded.merchantId,
        };
        return next();
      }
    } catch (_) {
      return next(new ApiError(401, '无效的令牌'));
    }

    return next(new ApiError(401, '无效的令牌'));
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new ApiError(401, '令牌已过期，请重新登录'));
    }
    if (error.name === 'JsonWebTokenError') {
      return next(new ApiError(401, '无效的令牌'));
    }
    next(error);
  }
};
const { ApiError, success } = require('../utils/response');

// 确保上传目录存在
const uploadDir = path.join(__dirname, '../../uploads/avatars');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// multer 存储配置 - 先存到内存，sharp处理后再写磁盘
const storage = multer.memoryStorage();

// 文件过滤
const fileFilter = (req, file, cb) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('只支持 JPG、PNG、GIF、WebP 格式的图片'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 前端已压缩，但放宽到20MB兜底
  }
});

/**
 * 服务端图片压缩处理
 * - 自动将图片缩放到最大 1920px
 * - 输出 JPEG 格式，质量 80%
 * - GIF 不做处理（保留动图）
 * - 小于 200KB 的图不压缩
 */
async function processImage(buffer, mimetype) {
  // GIF 不处理
  if (mimetype === 'image/gif') {
    return buffer;
  }

  try {
    const image = sharp(buffer);
    const metadata = await image.metadata();

    // 计算是否需要缩放
    let pipeline = image;
    const maxDimension = 1920;

    if (metadata.width > maxDimension || metadata.height > maxDimension) {
      pipeline = pipeline.resize(maxDimension, maxDimension, {
        fit: 'inside',
        withoutEnlargement: true
      });
    }

    // 转为 JPEG，质量 80%
    const processed = await pipeline
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();

    // 如果压缩后反而更大，返回原 buffer
    if (processed.length >= buffer.length) {
      console.log(`[sharp] 压缩后更大(${(processed.length/1024).toFixed(1)}KB > ${(buffer.length/1024).toFixed(1)}KB)，使用原文件`);
      return buffer;
    }

    const saved = ((1 - processed.length / buffer.length) * 100).toFixed(1);
    console.log(`[sharp] ${metadata.width}x${metadata.height} -> jpeg q80: ${(buffer.length/1024).toFixed(1)}KB -> ${(processed.length/1024).toFixed(1)}KB (节省${saved}%)`);

    return processed;
  } catch (err) {
    console.error('[sharp] 图片处理失败，使用原文件:', err.message);
    return buffer;
  }
}

/**
 * 上传图片
 * POST /api/upload/image
 * multipart/form-data, field: image
 * 
 * 流程：接收原图 -> sharp压缩 -> 保存到磁盘 -> 返回URL
 */
router.post('/image', uploadAuth, (req, res, next) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(400, '图片大小不能超过20MB'));
      }
      return next(new ApiError(400, err.message || '图片上传失败'));
    }

    if (!req.file) {
      return next(new ApiError(400, '请选择图片'));
    }

    try {
      // 服务端压缩
      const processedBuffer = await processImage(req.file.buffer, req.file.mimetype);

      // 生成文件名
      const ext = '.jpg'; // 统一输出 jpg
      const filename = `${req.user.id}_${Date.now()}${ext}`;
      const filePath = path.join(uploadDir, filename);

      // 写入磁盘
      await fs.promises.writeFile(filePath, processedBuffer);

      // 返回可访问的URL路径
      const imageUrl = `/uploads/avatars/${filename}`;

      // 图片内容安全审核
      // 使用 base64 发送图片审核（腾讯云无法下载我们服务器的图片）
      const fileBase64 = processedBuffer.toString('base64');
      const imageModeration = await contentSecurity.moderateImage(imageUrl, { userId: req.user.id, fileBase64 });
      if (!imageModeration.pass) {
        // 审核不通过，删除已保存的文件
        try {
          await fs.promises.unlink(filePath);
        } catch (unlinkErr) {
          console.error('[upload] 删除违规图片失败:', unlinkErr.message);
        }
        return next(new ApiError(400, imageModeration.reason || '图片包含违规内容'));
      }

      success(res, { url: imageUrl }, '上传成功');
    } catch (writeErr) {
      console.error('[upload] 文件写入失败:', writeErr);
      return next(new ApiError(500, '图片保存失败'));
    }
  });
});

module.exports = router;
