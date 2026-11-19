/**
 * 代金券业务逻辑
 */
const prisma = require('../config/database');
const { ApiError } = require('../utils/response');

// 8位兑换码字符集（排除易混淆字符: 0/O, 1/I/L）
const REDEEM_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function generateRedeemCode() {
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += REDEEM_CHARS[Math.floor(Math.random() * REDEEM_CHARS.length)];
  }
  return code;
}

function verifyRedeemCodeIntegrity(code) {
  return /^[A-HJ-NP-Z2-9]{8}$/.test(code);
}

async function createVoucherBatch(merchantId, data) {
  const { name, description, faceValue, totalQuantity, validDays = 30 } = data;
  const pointsPerVoucher = faceValue;
  const totalPointsCost = pointsPerVoucher * totalQuantity;

  const merchant = await prisma.user.findUnique({ where: { id: merchantId } });
  if (!merchant || merchant.role !== 'merchant') {
    throw new ApiError(403, '只有商家可以创建代金券');
  }
  if (merchant.totalPoints < totalPointsCost) {
    throw new ApiError(400, `积分不足，需要 ${totalPointsCost} 积分，当前可用 ${merchant.totalPoints} 积分`);
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: merchantId },
      data: {
        totalPoints: { decrement: totalPointsCost },
        frozenPoints: { increment: totalPointsCost },
      },
    });

    await tx.transaction.create({
      data: {
        userId: merchantId,
        type: 'freeze',
        amount: totalPointsCost,
        beforeBalance: merchant.totalPoints,
        afterBalance: merchant.totalPoints - totalPointsCost,
        paymentMode: 'points',
        description: `创建代金券批次「${name}」冻结 ${totalPointsCost} 积分`,
      },
    });

    const batch = await tx.voucherBatch.create({
      data: {
        merchantId,
        name,
        description,
        faceValue,
        pointsPerVoucher,
        totalQuantity,
        remainingQty: totalQuantity,
        validDays,
        status: 'active',
      },
    });

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + validDays);

    for (let i = 0; i < totalQuantity; i++) {
      let redeemCode;
      let attempts = 0;
      do {
        redeemCode = generateRedeemCode();
        const exists = await tx.voucherCode.findUnique({ where: { redeemCode } });
        if (!exists) break;
        attempts++;
      } while (attempts < 10);

      await tx.voucherCode.create({
        data: {
          batchId: batch.id,
          redeemCode,
          status: 'unused',
          validUntil,
          faceValue: faceValue,
        },
      });
    }

    return batch;
  });

  return result;
}

async function getMerchantBatches(merchantId, { page = 1, pageSize = 20 } = {}) {
  const where = { merchantId };
  const [list, total] = await Promise.all([
    prisma.voucherBatch.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { _count: { select: { codes: true } } },
    }),
    prisma.voucherBatch.count({ where }),
  ]);
  return { list, total };
}

async function getVoucherBatches(merchantId, opts) {
  return getMerchantBatches(merchantId, opts);
}

async function getAllBatches({ page = 1, pageSize = 20, status, merchantId } = {}) {
  const where = {};
  if (status) where.status = status;
  if (merchantId) where.merchantId = merchantId;
  const [list, total] = await Promise.all([
    prisma.voucherBatch.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        merchant: { select: { id: true, merchantName: true } },
        _count: { select: { codes: true } },
      },
    }),
    prisma.voucherBatch.count({ where }),
  ]);
  return { list, total };
}

async function getBatchDetail(batchId) {
  const batch = await prisma.voucherBatch.findUnique({
    where: { id: batchId },
    include: { codes: { orderBy: { createdAt: 'asc' } } },
  });
  if (!batch) throw new ApiError(404, '批次不存在');
  return batch;
}

async function getVoucherBatchById(batchId, merchantId) {
  const batch = await prisma.voucherBatch.findUnique({
    where: { id: batchId },
    include: { codes: { orderBy: { createdAt: 'asc' } } },
  });
  if (!batch) throw new ApiError(404, '批次不存在');
  if (batch.merchantId !== merchantId) throw new ApiError(403, '无权访问此批次');
  return batch;
}

async function getVoucherCodesByBatch(batchId, { page = 1, pageSize = 20 } = {}) {
  const where = { batchId };
  const [list, total] = await Promise.all([
    prisma.voucherCode.findMany({
      where, orderBy: { createdAt: 'asc' },
      skip: (page - 1) * pageSize, take: pageSize,
    }),
    prisma.voucherCode.count({ where }),
  ]);
  return { list, total };
}

async function getAvailableQty(batchId) {
  const count = await prisma.voucherCode.count({
    where: { batchId, status: 'unused', userId: null },
  });
  return count;
}

async function getBatchAvailableQuantities(merchantId) {
  const batches = await prisma.voucherBatch.findMany({
    where: { merchantId, status: 'active' },
    select: { id: true, name: true, faceValue: true, totalQuantity: true, distributedQty: true },
  });

  const result = await Promise.all(
    batches.map(async (batch) => {
      const availableCount = await prisma.voucherCode.count({
        where: { batchId: batch.id, status: 'unused', userId: null },
      });
      return {
        id: batch.id,
        name: batch.name,
        faceValue: batch.faceValue,
        totalQuantity: batch.totalQuantity,
        distributedQty: batch.distributedQty,
        availableQuantity: availableCount,
      };
    })
  );
  return result;
}

async function getVoucherByRedeemCode(merchantId, redeemCode) {
  if (!verifyRedeemCodeIntegrity(redeemCode)) {
    throw new ApiError(400, '兑换码格式不正确，请输入8位大写字母和数字组合');
  }
  const voucher = await prisma.voucherCode.findUnique({
    where: { redeemCode },
    include: { batch: { select: { name: true, faceValue: true, description: true, merchantId: true, merchant: { select: { merchantName: true } } } } },
  });
  if (!voucher) throw new ApiError(404, '兑换码不存在');
  if (voucher.batch.merchantId !== merchantId) throw new ApiError(403, '该代金券不属于您');
  if (voucher.status === 'redeemed') throw new ApiError(400, '该代金券已被核销');
  if (voucher.status === 'expired') throw new ApiError(400, '该代金券已过期');
  if (voucher.status === 'unused') throw new ApiError(400, '该代金券尚未分配给用户，无法核销');
  return voucher;
}

async function queryVoucherByCode(redeemCode) {
  if (!verifyRedeemCodeIntegrity(redeemCode)) {
    throw new ApiError(400, '兑换码格式不正确');
  }
  const voucher = await prisma.voucherCode.findUnique({
    where: { redeemCode },
    include: { batch: { select: { name: true, faceValue: true, description: true, merchantId: true, merchant: { select: { merchantName: true } } } } },
  });
  if (!voucher) throw new ApiError(404, '兑换码不存在');
  return voucher;
}

async function redeemVoucher(merchantId, redeemCode) {
  const voucher = await getVoucherByRedeemCode(merchantId, redeemCode);
  if (voucher.status !== 'assigned') {
    throw new ApiError(400, '该代金券状态不允许核销');
  }

  const updated = await prisma.voucherCode.update({
    where: { id: voucher.id },
    data: { status: 'redeemed', redeemedAt: new Date() },
  });

  // 注意: VoucherBatch 没有 redeemedQty 字段
  // 核销数量可通过 VoucherCode.count({ status: 'redeemed' }) 查询

  // 解冻商家积分（核销后释放冻结的积分）
  const batch = await prisma.voucherBatch.findUnique({ where: { id: voucher.batchId } });
  if (batch && batch.faceValue > 0) {
    const merchant = await prisma.user.findUnique({ where: { id: merchantId } });
    if (merchant && merchant.frozenPoints > 0) {
      const unfreezeAmount = Math.min(batch.faceValue, merchant.frozenPoints);
      await prisma.user.update({
        where: { id: merchantId },
        data: { frozenPoints: { decrement: unfreezeAmount } },
      });
      console.log(`[核销] 商家${merchantId}解冻积分${unfreezeAmount}, 原冻结${merchant.frozenPoints}`);
    }
  }

  return updated;
}

async function getRedeemHistory(merchantId, { page = 1, pageSize = 20 } = {}) {
  const where = { status: 'redeemed', batch: { merchantId } };
  const [list, total] = await Promise.all([
    prisma.voucherCode.findMany({
      where, orderBy: { redeemedAt: 'desc' },
      skip: (page - 1) * pageSize, take: pageSize,
      include: { batch: { select: { name: true, faceValue: true } } },
    }),
    prisma.voucherCode.count({ where }),
  ]);
  return { list, total };
}

/**
 * 分配代金券给用户（选中用户后调用）
 * 在事务内调用时传入 tx
 */
async function distributeVoucherToUser(batchId, userId, tx = null) {
  const db = tx || prisma;
  
  const voucher = await db.voucherCode.findFirst({
    where: { batchId, status: 'unused', userId: null },
    orderBy: { createdAt: 'asc' },
  });

  if (!voucher) {
    throw new ApiError(400, '该批次没有可用的代金券了');
  }

  const updated = await db.voucherCode.update({
    where: { id: voucher.id },
    data: {
      userId,
      status: 'assigned',
    },
  });

  await db.voucherBatch.update({
    where: { id: batchId },
    data: { distributedQty: { increment: 1 } },
  });

  return updated;
}

async function expireVouchers() {
  const now = new Date();
  const result = await prisma.voucherCode.updateMany({
    where: { status: 'unused', validUntil: { lt: now } },
    data: { status: 'expired' },
  });
  return result.count;
}

async function getUserVouchers(userId) {
  return prisma.voucherCode.findMany({
    where: { userId, status: { in: ['assigned', 'unused'] } },
    include: { batch: { select: { name: true, faceValue: true, description: true, merchantId: true, merchant: { select: { merchantName: true } } } } },
    orderBy: { validUntil: 'asc' },
  });
}

async function getMyVouchers(userId, { page = 1, pageSize = 20, status } = {}) {
  const where = { userId };
  if (status) where.status = status;
  const [list, total] = await Promise.all([
    prisma.voucherCode.findMany({
      where, orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize, take: pageSize,
      include: { batch: { select: { name: true, faceValue: true, description: true } } },
    }),
    prisma.voucherCode.count({ where }),
  ]);
  return { list, total };
}



// Admin用别名和查询函数
async function getAllVoucherBatches(opts = {}) {
  return getAllBatches(opts);
}

async function getAllVoucherCodes({ page = 1, pageSize = 20, status, batchId } = {}) {
  const where = {};
  if (status) where.status = status;
  if (batchId) where.batchId = batchId;
  const [list, total] = await Promise.all([
    prisma.voucherCode.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        batch: { select: { name: true, faceValue: true } },
        user: { select: { id: true, nickname: true } },
      },
    }),
    prisma.voucherCode.count({ where }),
  ]);
  return { list, total };
}

module.exports = {
  generateRedeemCode, verifyRedeemCodeIntegrity,
  createVoucherBatch, getVoucherBatches, getMerchantBatches, getAllBatches,
  getAllVoucherBatches,
  getAllVoucherCodes,
  getBatchDetail, getVoucherBatchById, getVoucherCodesByBatch,
  getAvailableQty, getBatchAvailableQuantities,
  getVoucherByRedeemCode, queryVoucherByCode, redeemVoucher, getRedeemHistory,
  distributeVoucherToUser, expireVouchers, getUserVouchers, getMyVouchers,
};
