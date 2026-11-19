const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function migrate() {
  const rows = await prisma.rotationAd.findMany({
    where: { endTime: null, expiresAt: { not: null } }
  });
  for (const r of rows) {
    await prisma.rotationAd.update({
      where: { id: r.id },
      data: {
        endTime: r.expiresAt,
        startTime: r.startTime || r.approvedAt || r.createdAt,
      }
    });
  }
  console.log('Migrated ' + rows.length + ' records');
  await prisma.$disconnect();
}

migrate().catch(e => { console.error(e); process.exit(1); });
