import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  // сводная статистика для дашборда
  async dashboard() {
    const [users, executors, services, orders, revenueAgg, pendingPayouts] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.userRole.count({ where: { role: { name: 'EXECUTOR' } } }),
      this.prisma.service.count({ where: { status: 'ACTIVE' } }),
      this.prisma.order.count(),
      this.prisma.transaction.aggregate({ where: { type: 'PLATFORM_FEE' }, _sum: { amountCents: true } }),
      this.prisma.payout.count({ where: { status: 'PENDING' } }),
    ]);
    return {
      users,
      executors,
      activeServices: services,
      orders,
      platformRevenueCents: revenueAgg._sum.amountCents ?? 0,
      pendingPayouts,
    };
  }

  listUsers(q?: string, page = 1, limit = 20) {
    return this.prisma.user.findMany({
      where: q ? { OR: [{ email: { contains: q, mode: 'insensitive' } }, { fullName: { contains: q, mode: 'insensitive' } }] } : {},
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: { id: true, email: true, fullName: true, status: true, createdAt: true,
        roles: { select: { role: { select: { name: true } } } } },
    });
  }

  async setUserStatus(adminId: string, userId: string, status: 'ACTIVE' | 'BLOCKED') {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { status } });
    await this.log(adminId, status === 'BLOCKED' ? 'user.block' : 'user.unblock', 'User', userId);
    return user;
  }

  // модерация услуги
  async moderateService(adminId: string, serviceId: string, action: 'approve' | 'reject', reason?: string) {
    const service = await this.prisma.service.update({
      where: { id: serviceId },
      data: action === 'approve'
        ? { status: 'ACTIVE', rejectionReason: null }
        : { status: 'REJECTED', rejectionReason: reason },
    });
    await this.log(adminId, `service.${action}`, 'Service', serviceId, { reason });
    return service;
  }

  // комиссия платформы и прочие настройки
  setSetting(adminId: string, key: string, value: unknown) {
    return this.prisma.$transaction([
      this.prisma.platformSetting.upsert({ where: { key }, create: { key, value: value as any }, update: { value: value as any } }),
      this.prisma.adminLog.create({ data: { actorId: adminId, action: 'setting.update', entityType: 'PlatformSetting', entityId: key, meta: { value } } }),
    ]);
  }

  listTransactions(page = 1, limit = 50) {
    return this.prisma.transaction.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { order: { select: { number: true } } },
    });
  }

  logs(page = 1, limit = 50) {
    return this.prisma.adminLog.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { actor: { select: { email: true, fullName: true } } },
    });
  }

  private log(actorId: string, action: string, entityType?: string, entityId?: string, meta?: object) {
    return this.prisma.adminLog.create({ data: { actorId, action, entityType, entityId, meta } });
  }
}
