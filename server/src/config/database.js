const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['warn', 'error'],
});

// 启用 SQLite WAL 模式，提升并发写入性能
prisma.$executeRawUnsafe('PRAGMA journal_mode=WAL')
  .catch(err => console.warn('[DB] Failed to enable WAL mode:', err.message));

module.exports = prisma;
