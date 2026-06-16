import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import {
  OrderEmailData,
  welcomeEmail,
  orderCreatedClientEmail,
  newOrderExecutorEmail,
  orderPaidEmail,
  orderCompletedEmail,
} from './templates';

/**
 * Сервис отправки писем.
 *
 * - Если заданы SMTP_HOST/SMTP_PORT — письма уходят реально через SMTP.
 * - Если SMTP не настроен (например, в dev) — используется jsonTransport:
 *   письмо не отправляется, а логируется. Это позволяет разрабатывать без
 *   почтового сервера и видеть, какие письма ушли бы.
 *
 * Любая ошибка отправки логируется, но НЕ пробрасывается — почта не должна
 * ломать основной бизнес-процесс (создание заказа, оплату и т.д.).
 */
@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private transporter!: Transporter;
  private readonly from = process.env.MAIL_FROM || 'Servio <no-reply@servio.local>';
  private readonly frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  // адрес для дублирования уведомлений о заказах (владелец площадки), опционально
  private readonly ordersNotify = process.env.ORDERS_NOTIFY_EMAIL || '';
  private live = false;

  onModuleInit() {
    const host = process.env.SMTP_HOST;
    if (host) {
      this.transporter = nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true', // true для 465
        auth:
          process.env.SMTP_USER && process.env.SMTP_PASS
            ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
            : undefined,
      });
      this.live = true;
      this.logger.log(`SMTP настроен: ${host}:${process.env.SMTP_PORT || 587}`);
    } else {
      // dev-режим: письма не уходят, а логируются
      this.transporter = nodemailer.createTransport({ jsonTransport: true });
      this.logger.warn(
        'SMTP не настроен (SMTP_HOST пуст) — письма будут логироваться, а не отправляться. Задайте SMTP_* в .env для реальной отправки.',
      );
    }
  }

  /** Базовая отправка. Никогда не бросает исключение. */
  private async send(to: string | string[], subject: string, html: string) {
    if (!to || (Array.isArray(to) && to.length === 0)) return;
    try {
      const info = await this.transporter.sendMail({ from: this.from, to, subject, html });
      if (this.live) {
        this.logger.log(`Письмо отправлено → ${to} (${subject})`);
      } else {
        this.logger.log(`[DEV] Письмо НЕ отправлено (нет SMTP) → ${to} (${subject})`);
      }
      return info;
    } catch (err) {
      this.logger.error(`Не удалось отправить письмо → ${to} (${subject}): ${(err as Error).message}`);
    }
  }

  // ---------------- Аккаунты ----------------

  async sendWelcome(to: string, name: string, verifyUrl: string) {
    const { subject, html } = welcomeEmail({ name, verifyUrl });
    await this.send(to, subject, html);
  }

  // ---------------- Заказы ----------------

  async sendOrderCreatedToClient(to: string, name: string, order: OrderEmailData) {
    const payUrl = `${this.frontendUrl}/dashboard`;
    const { subject, html } = orderCreatedClientEmail({ name, order, payUrl });
    await this.send(to, subject, html);
  }

  async sendNewOrderToExecutor(to: string, name: string, order: OrderEmailData) {
    const dashboardUrl = `${this.frontendUrl}/dashboard`;
    const { subject, html } = newOrderExecutorEmail({ name, order, dashboardUrl });
    const recipients = this.ordersNotify ? [to, this.ordersNotify] : to;
    await this.send(recipients, subject, html);
  }

  async sendOrderPaid(to: string, name: string, order: OrderEmailData, isExecutor: boolean) {
    const url = `${this.frontendUrl}/dashboard`;
    const { subject, html } = orderPaidEmail({ name, order, isExecutor, url });
    await this.send(to, subject, html);
  }

  async sendOrderCompleted(to: string, name: string, order: OrderEmailData, isExecutor: boolean) {
    const url = `${this.frontendUrl}/dashboard`;
    const { subject, html } = orderCompletedEmail({ name, order, isExecutor, url });
    await this.send(to, subject, html);
  }
}
