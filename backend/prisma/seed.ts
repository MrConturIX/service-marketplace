import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // --- Роли ---
  const roles = [
    { name: 'CLIENT', description: 'Заказчик услуг', permissions: ['order:create', 'review:create'] },
    { name: 'EXECUTOR', description: 'Исполнитель', permissions: ['service:create', 'payout:request'] },
    { name: 'ADMIN', description: 'Администратор', permissions: ['user:manage', 'service:moderate', 'payout:manage'] },
    { name: 'SUPERADMIN', description: 'Суперадмин', permissions: ['*'] },
  ];
  for (const r of roles) {
    await prisma.role.upsert({ where: { name: r.name }, create: r, update: {} });
  }

  // --- Настройка комиссии платформы ---
  await prisma.platformSetting.upsert({
    where: { key: 'platform_fee_percent' },
    create: { key: 'platform_fee_percent', value: 10 },
    update: {},
  });

  // --- Категории ---
  const categories = [
    { name: 'Дизайн', slug: 'design' },
    { name: 'Разработка', slug: 'development' },
    { name: 'Маркетинг', slug: 'marketing' },
    { name: 'Тексты и перевод', slug: 'writing' },
    { name: 'Видео и анимация', slug: 'video' },
    { name: 'Музыка и аудио', slug: 'audio' },
  ];
  for (const [i, c] of categories.entries()) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      create: { ...c, sortOrder: i },
      update: {},
    });
  }

  // --- Администратор (2FA нужно настроить при первом входе) ---
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });
  await prisma.user.upsert({
    where: { email: 'admin@marketplace.local' },
    create: {
      email: 'admin@marketplace.local',
      passwordHash: await bcrypt.hash('Admin12345', 12),
      fullName: 'Platform Admin',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      roles: { create: { roleId: adminRole.id } },
    },
    update: {},
  });

  // eslint-disable-next-line no-console
  console.log('Seed завершён. Admin: admin@marketplace.local / Admin12345 (настройте 2FA)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
