import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PayoutMethod, PayoutStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PayoutsService {
  constructor(private prisma: PrismaService) {}

  // --- Баланс кошелька исполнителя (доступно к выводу + заморожено в эскроу) ---
  async getWallet(userId: string) {
    // создаём кошелёк «на лету», если его ещё нет (напр., у нового исполнителя)
    const wallet = await this.prisma.wallet.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { availableCents: true, pendingCents: true, currency: true },
    });
    return wallet;
  }

  // --- Исполнитель запрашивает вывод доступных средств ---
  async request(userId: string, amountCents: number, method: PayoutMethod, destination: object) {
    if (amountCents < 1000) {
      throw new BadRequestException('Минимальная сумма вывода — 10.00');
    }
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    if (!wallet || wallet.availableCents < amountCents) {
      throw new BadRequestException('Недостаточно доступных средств');
    }

    // атомарно: резервируем средства (списываем из available) + создаём заявку + транзакцию
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.wallet.update({
        where: { id: wallet.id },
        data: { availableCents: { decrement: amountCents } },
      });

      const payout = await tx.payout.create({
        data: {
          userId,
          amountCents,
          currency: wallet.currency,
          method,
          status: 'PENDING',
          destination,
        },
      });

      await tx.transaction.create({
        data: {
          walletId: wallet.id,
          payoutId: payout.id,
          type: 'PAYOUT',
          direction: 'DEBIT',
          amountCents,
          balanceAfterCents: updated.availableCents,
          description: 'Заявка на вывод средств',
        },
      });

      return payout;
    });
  }

  async listMine(userId: string) {
    return this.prisma.payout.findMany({
      where: { userId },
      orderBy: { requestedAt: 'desc' },
    });
  }

  // --- Админ: список заявок на вывод ---
  async listAll(status?: PayoutStatus) {
    return this.prisma.payout.findMany({
      where: status ? { status } : {},
      orderBy: { requestedAt: 'asc' },
      include: { user: { select: { id: true, fullName: true, email: true } } },
    });
  }

  // --- Админ одобряет/выплачивает ---
  async approve(adminId: string, payoutId: string, providerRef?: string) {
    const payout = await this.prisma.payout.findUnique({ where: { id: payoutId } });
    if (!payout) throw new NotFoundException('Заявка не найдена');
    if (payout.status !== 'PENDING') throw new BadRequestException('Заявка уже обработана');

    const updated = await this.prisma.payout.update({
      where: { id: payoutId },
      data: {
        status: 'PAID',
        reviewedById: adminId,
        reviewedAt: new Date(),
        paidAt: new Date(),
        providerRef,
      },
    });
    await this.log(adminId, 'payout.approve', payoutId, { amountCents: payout.amountCents });
    return updated;
  }

  // --- Админ отклоняет: возвращаем средства на доступный баланс ---
  async reject(adminId: string, payoutId: string, reason: string) {
    const payout = await this.prisma.payout.findUnique({ where: { id: payoutId } });
    if (!payout) throw new NotFoundException('Заявка не найдена');
    if (payout.status !== 'PENDING') throw new BadRequestException('Заявка уже обработана');

    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId: payout.userId } });
      const updatedWallet = await tx.wallet.update({
        where: { id: wallet.id },
        data: { availableCents: { increment: payout.amountCents } },
      });
      await tx.transaction.create({
        data: {
          walletId: wallet.id,
          payoutId: payout.id,
          type: 'ADJUSTMENT',
          direction: 'CREDIT',
          amountCents: payout.amountCents,
          balanceAfterCents: updatedWallet.availableCents,
          description: `Возврат по отклонённой выплате: ${reason}`,
        },
      });
      const updated = await tx.payout.update({
        where: { id: payoutId },
        data: {
          status: 'REJECTED',
          reviewedById: adminId,
          reviewedAt: new Date(),
          rejectionReason: reason,
        },
      });
      await this.log(adminId, 'payout.reject', payoutId, { reason });
      return updated;
    });
  }

  private log(actorId: string, action: string, entityId: string, meta: object) {
    return this.prisma.adminLog.create({
      data: { actorId, action, entityType: 'Payout', entityId, meta },
    });
  }
}
