import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { OrderEmailData } from '../mail/templates';
import { CreateOrderDto } from './dto/create-order.dto';
import { DeliverOrderDto } from './dto/deliver-order.dto';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private mail: MailService,
  ) {}

  // Загружает заказ с участниками и услугой — для писем.
  private async loadForEmail(orderId: string) {
    return this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        number: true,
        amountCents: true,
        payoutCents: true,
        currency: true,
        status: true,
        service: { select: { title: true } },
        client: { select: { email: true, fullName: true } },
        executor: { select: { email: true, fullName: true } },
      },
    });
  }

  private toEmailData(o: {
    number: string;
    amountCents: number;
    payoutCents: number;
    currency: string;
    status: string;
    service: { title: string };
  }, counterpartyName?: string): OrderEmailData {
    return {
      number: o.number,
      serviceTitle: o.service.title,
      amountCents: o.amountCents,
      payoutCents: o.payoutCents,
      currency: o.currency,
      status: o.status,
      counterpartyName,
    };
  }

  // Уведомления о создании заказа (клиенту и исполнителю). Ошибки не критичны.
  private async notifyCreated(orderId: string) {
    try {
      const o = await this.loadForEmail(orderId);
      if (!o) return;
      await this.mail.sendOrderCreatedToClient(
        o.client.email,
        o.client.fullName,
        this.toEmailData(o, o.executor.fullName),
      );
      await this.mail.sendNewOrderToExecutor(
        o.executor.email,
        o.executor.fullName,
        this.toEmailData(o, o.client.fullName),
      );
    } catch {
      /* почта не должна влиять на основной поток */
    }
  }

  private async notifyCompleted(orderId: string) {
    try {
      const o = await this.loadForEmail(orderId);
      if (!o) return;
      await this.mail.sendOrderCompleted(
        o.client.email,
        o.client.fullName,
        this.toEmailData(o, o.executor.fullName),
        false,
      );
      await this.mail.sendOrderCompleted(
        o.executor.email,
        o.executor.fullName,
        this.toEmailData(o, o.client.fullName),
        true,
      );
    } catch {
      /* no-op */
    }
  }

  // текущая комиссия платформы (%) из настроек, по умолчанию 10%
  private async getFeePercent(): Promise<number> {
    const s = await this.prisma.platformSetting.findUnique({
      where: { key: 'platform_fee_percent' },
    });
    return (s?.value as number) ?? 10;
  }

  private async nextOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const count = await this.prisma.order.count();
    return `ORD-${year}-${String(count + 1).padStart(6, '0')}`;
  }

  // --- Клиент создаёт заказ: фиксируем цену и комиссию на текущий момент ---
  async create(clientId: string, dto: CreateOrderDto) {
    const service = await this.prisma.service.findUnique({
      where: { id: dto.serviceId },
      select: { id: true, executorId: true, priceCents: true, currency: true, deliveryDays: true, status: true },
    });
    if (!service || service.status !== 'ACTIVE') {
      throw new NotFoundException('Услуга недоступна для заказа');
    }
    if (service.executorId === clientId) {
      throw new BadRequestException('Нельзя заказать собственную услугу');
    }

    const feePercent = await this.getFeePercent();
    const amountCents = service.priceCents;
    const feeCents = Math.round((amountCents * feePercent) / 100);
    const payoutCents = amountCents - feeCents;

    const order = await this.prisma.order.create({
      data: {
        number: await this.nextOrderNumber(),
        serviceId: service.id,
        clientId,
        executorId: service.executorId,
        status: 'PENDING_PAYMENT',
        amountCents,
        feeCents,
        payoutCents,
        currency: service.currency,
        requirements: dto.requirements,
      },
    });

    // письма клиенту и исполнителю (не блокируют ответ)
    void this.notifyCreated(order.id);
    return order;
  }

  // --- Исполнитель сдаёт работу ---
  async deliver(executorId: string, orderId: string, dto: DeliverOrderDto) {
    const order = await this.getOwned(orderId, { executorId });
    if (!['PAID', 'IN_PROGRESS'].includes(order.status)) {
      throw new BadRequestException('Заказ нельзя сдать в текущем статусе');
    }
    return this.prisma.order.update({
      where: { id: orderId },
      data: { status: 'DELIVERED', deliveredAt: new Date(), deliveryNote: dto.deliveryNote },
    });
  }

  // --- Клиент принимает работу → разморозка средств исполнителю (эскроу release) ---
  async complete(clientId: string, orderId: string) {
    const order = await this.getOwned(orderId, { clientId });
    if (order.status !== 'DELIVERED') {
      throw new BadRequestException('Принять можно только сданный заказ');
    }

    // Всё в одной транзакции: статус заказа + движения по кошельку (атомарно)
    const result = await this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUniqueOrThrow({
        where: { userId: order.executorId },
      });

      // 1) снимаем сумму из «замороженных» (была положена туда при оплате)
      const pendingAfter = wallet.pendingCents - order.payoutCents;
      // 2) зачисляем в «доступные»
      const availableAfter = wallet.availableCents + order.payoutCents;

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { pendingCents: pendingAfter, availableCents: availableAfter },
      });

      await tx.transaction.create({
        data: {
          walletId: wallet.id,
          orderId: order.id,
          type: 'ORDER_RELEASE',
          direction: 'CREDIT',
          amountCents: order.payoutCents,
          balanceAfterCents: availableAfter,
          description: `Зачисление за заказ ${order.number}`,
        },
      });

      await tx.service.update({
        where: { id: order.serviceId },
        data: { ordersCount: { increment: 1 } },
      });

      return tx.order.update({
        where: { id: order.id },
        data: { status: 'COMPLETED', completedAt: new Date() },
      });
    });

    // письма обеим сторонам о завершении (не блокируют ответ)
    void this.notifyCompleted(orderId);
    return result;
  }

  async listForUser(userId: string, role: 'client' | 'executor') {
    return this.prisma.order.findMany({
      where: role === 'client' ? { clientId: userId } : { executorId: userId },
      orderBy: { createdAt: 'desc' },
      include: { service: { select: { title: true, slug: true } } },
    });
  }

  private async getOwned(orderId: string, who: { clientId?: string; executorId?: string }) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Заказ не найден');
    if (who.clientId && order.clientId !== who.clientId) throw new ForbiddenException();
    if (who.executorId && order.executorId !== who.executorId) throw new ForbiddenException();
    return order;
  }
}
