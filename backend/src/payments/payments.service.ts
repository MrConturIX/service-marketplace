import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Stripe from 'stripe';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { OrderEmailData } from '../mail/templates';

@Injectable()
export class PaymentsService {
  private stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? 'sk_test_x', {
    apiVersion: '2024-06-20',
  });

  constructor(
    private prisma: PrismaService,
    private mail: MailService,
  ) {}

  // Письма обеим сторонам об оплате (ошибки не критичны).
  private async notifyPaid(orderId: string) {
    try {
      const o = await this.prisma.order.findUnique({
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
      if (!o) return;
      const base: OrderEmailData = {
        number: o.number,
        serviceTitle: o.service.title,
        amountCents: o.amountCents,
        payoutCents: o.payoutCents,
        currency: o.currency,
        status: o.status,
      };
      await this.mail.sendOrderPaid(
        o.client.email,
        o.client.fullName,
        { ...base, counterpartyName: o.executor.fullName },
        false,
      );
      await this.mail.sendOrderPaid(
        o.executor.email,
        o.executor.fullName,
        { ...base, counterpartyName: o.client.fullName },
        true,
      );
    } catch {
      /* no-op */
    }
  }

  // ---------------------------------------------------------------------------
  //  Создание платёжной сессии под заказ (Stripe PaymentIntent)
  //  Защита от двойных списаний: idempotencyKey уникален в БД и передаётся в Stripe
  // ---------------------------------------------------------------------------
  async createCheckout(clientId: string, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    });
    if (!order) throw new NotFoundException('Заказ не найден');
    if (order.clientId !== clientId) throw new BadRequestException('Это не ваш заказ');
    if (order.status !== 'PENDING_PAYMENT') {
      throw new BadRequestException('Заказ уже оплачен или закрыт');
    }
    // если PaymentIntent уже создавался — переиспользуем (идемпотентность)
    if (order.payment?.providerRef) {
      const intent = await this.stripe.paymentIntents.retrieve(order.payment.providerRef);
      return { clientSecret: intent.client_secret, paymentId: order.payment.id };
    }

    // детерминированный ключ идемпотентности на заказ
    const idempotencyKey = createHash('sha256')
      .update(`order:${order.id}:checkout`)
      .digest('hex');

    const intent = await this.stripe.paymentIntents.create(
      {
        amount: order.amountCents,
        currency: order.currency.toLowerCase(),
        metadata: { orderId: order.id },
        automatic_payment_methods: { enabled: true },
      },
      { idempotencyKey },
    );

    const payment = await this.prisma.payment.create({
      data: {
        orderId: order.id,
        provider: 'STRIPE',
        status: 'PROCESSING',
        amountCents: order.amountCents,
        currency: order.currency,
        providerRef: intent.id,
        idempotencyKey,
      },
    });

    return { clientSecret: intent.client_secret, paymentId: payment.id };
  }

  // ---------------------------------------------------------------------------
  //  Webhook от Stripe. Подпись проверяется → событие нельзя подделать.
  //  На payment_intent.succeeded: помечаем заказ оплаченным и кладём средства
  //  исполнителя в эскроу (pendingCents) одной транзакцией.
  // ---------------------------------------------------------------------------
  async handleStripeWebhook(rawBody: Buffer, signature: string) {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(
        rawBody,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET as string,
      );
    } catch {
      throw new BadRequestException('Невалидная подпись webhook');
    }

    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data.object as Stripe.PaymentIntent;
      await this.markOrderPaid(intent.id, intent.metadata?.orderId, event.id);
    }
    return { received: true };
  }

  private async markOrderPaid(providerRef: string, orderId?: string, eventId?: string) {
    if (!orderId) return;

    const transitioned = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { payment: true },
      });
      // идемпотентность webhook: если уже оплачен — выходим
      if (!order || order.status !== 'PENDING_PAYMENT') return false;

      const dueAt = new Date();
      const svc = await tx.service.findUnique({
        where: { id: order.serviceId },
        select: { deliveryDays: true },
      });
      dueAt.setDate(dueAt.getDate() + (svc?.deliveryDays ?? 7));

      await tx.order.update({
        where: { id: order.id },
        data: { status: 'PAID', paidAt: new Date(), dueAt },
      });

      await tx.payment.update({
        where: { orderId: order.id },
        data: {
          status: 'SUCCEEDED',
          paidAt: new Date(),
          providerRef,
          rawPayload: { stripeEventId: eventId },
        },
      });

      // средства исполнителя замораживаем (эскроу) — выйдут после приёмки заказа
      const wallet = await tx.wallet.upsert({
        where: { userId: order.executorId },
        create: { userId: order.executorId, pendingCents: order.payoutCents },
        update: { pendingCents: { increment: order.payoutCents } },
      });

      await tx.transaction.create({
        data: {
          walletId: wallet.id,
          orderId: order.id,
          type: 'ORDER_HOLD',
          direction: 'CREDIT',
          amountCents: order.payoutCents,
          balanceAfterCents: wallet.availableCents,
          description: `Эскроу по заказу ${order.number}`,
        },
      });

      // комиссия платформы фиксируется отдельной записью (для отчётности)
      await tx.transaction.create({
        data: {
          walletId: wallet.id,
          orderId: order.id,
          type: 'PLATFORM_FEE',
          direction: 'DEBIT',
          amountCents: order.feeCents,
          balanceAfterCents: wallet.availableCents,
          description: `Комиссия платформы по заказу ${order.number}`,
        },
      });
      return true;
    });

    // письма об оплате — только при реальном переходе в PAID (идемпотентность)
    if (transitioned) void this.notifyPaid(orderId);
  }
}
