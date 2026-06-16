// HTML-шаблоны писем. Вёрстка email-безопасная: таблицы, инлайновые стили,
// max-width 600px. Всё в фирменной фиолетовой гамме Servio.

const BRAND = '#5b21b6';
const BRAND_DARK = '#4c1d95';
const INK = '#18151f';
const MUTED = '#6b6577';
const BG = '#f4f2f8';

export function formatMoney(cents: number, currency = 'USD'): string {
  const amount = (cents / 100).toLocaleString('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const sign = currency === 'USD' ? '$' : '';
  return sign ? `${sign}${amount}` : `${amount} ${currency}`;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: 'Ожидает оплаты',
  PAID: 'Оплачен',
  IN_PROGRESS: 'В работе',
  DELIVERED: 'Сдан на проверку',
  COMPLETED: 'Завершён',
  DISPUTED: 'Спор',
  CANCELLED: 'Отменён',
  REFUNDED: 'Возврат',
};

export interface OrderEmailData {
  number: string;
  serviceTitle: string;
  amountCents: number;
  payoutCents?: number;
  currency: string;
  status: string;
  counterpartyName?: string; // имя второй стороны (клиент/исполнитель)
}

// --- Базовый каркас письма ---
function layout(opts: { title: string; preview?: string; body: string }): string {
  return `<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(opts.title)}</title></head>
<body style="margin:0;padding:0;background:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK};">
${opts.preview ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(opts.preview)}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:24px 12px;">
  <tr><td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 1px 3px rgba(24,21,31,.08);">
      <!-- header -->
      <tr><td style="background:linear-gradient(120deg,${BRAND},${BRAND_DARK});padding:24px 32px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="background:rgba(255,255,255,.18);width:40px;height:40px;border-radius:11px;text-align:center;vertical-align:middle;color:#fff;font-weight:800;font-size:20px;">S</td>
          <td style="padding-left:12px;color:#fff;font-weight:800;font-size:20px;letter-spacing:-.02em;">Servio</td>
        </tr></table>
      </td></tr>
      <!-- body -->
      <tr><td style="padding:32px;">${opts.body}</td></tr>
      <!-- footer -->
      <tr><td style="padding:20px 32px;border-top:1px solid #eee;color:${MUTED};font-size:12px;line-height:1.6;">
        Это автоматическое письмо от платформы Servio — маркетплейса услуг.<br>
        Если вы не совершали это действие, просто проигнорируйте письмо.
      </td></tr>
    </table>
    <div style="color:${MUTED};font-size:11px;padding:16px 0;">© ${new Date().getFullYear()} Servio</div>
  </td></tr>
</table>
</body></html>`;
}

function button(label: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
    <td style="border-radius:12px;background:${BRAND};">
      <a href="${escapeAttr(url)}" target="_blank" style="display:inline-block;padding:13px 26px;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;border-radius:12px;">${escapeHtml(label)}</a>
    </td></tr></table>`;
}

function orderCard(o: OrderEmailData): string {
  const rows: Array<[string, string]> = [
    ['Заказ', o.number],
    ['Услуга', o.serviceTitle],
    ['Статус', STATUS_LABEL[o.status] ?? o.status],
    ['Сумма', formatMoney(o.amountCents, o.currency)],
  ];
  if (typeof o.payoutCents === 'number') {
    rows.push(['К выплате', formatMoney(o.payoutCents, o.currency)]);
  }
  if (o.counterpartyName) rows.push(['Контрагент', o.counterpartyName]);

  const trs = rows
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:10px 0;color:${MUTED};font-size:14px;${i ? 'border-top:1px solid #f0eef5;' : ''}">${escapeHtml(k)}</td>
         <td align="right" style="padding:10px 0;color:${INK};font-size:14px;font-weight:600;${i ? 'border-top:1px solid #f0eef5;' : ''}">${escapeHtml(v)}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9fc;border:1px solid #f0eef5;border-radius:14px;padding:6px 18px;margin:8px 0;">${trs}</table>`;
}

function h(text: string): string {
  return `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:${INK};letter-spacing:-.02em;">${escapeHtml(text)}</h1>`;
}
function p(text: string): string {
  return `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#37323f;">${text}</p>`;
}

// ============ Конкретные письма ============

export function welcomeEmail(d: { name: string; verifyUrl: string }) {
  return {
    subject: 'Добро пожаловать в Servio — подтвердите email',
    html: layout({
      title: 'Добро пожаловать в Servio',
      preview: 'Подтвердите адрес электронной почты, чтобы активировать аккаунт.',
      body:
        h(`Здравствуйте, ${d.name}!`) +
        p('Вы зарегистрировались на <b>Servio</b> — маркетплейсе услуг с защитой сделок через эскроу.') +
        p('Чтобы активировать аккаунт, подтвердите адрес электронной почты:') +
        button('Подтвердить email', d.verifyUrl) +
        p(`<span style="color:${MUTED};font-size:13px;">Если кнопка не работает, скопируйте ссылку в браузер:<br>${escapeHtml(d.verifyUrl)}</span>`),
    }),
  };
}

export function orderCreatedClientEmail(d: { name: string; order: OrderEmailData; payUrl: string }) {
  return {
    subject: `Заказ ${d.order.number} создан — ожидает оплаты`,
    html: layout({
      title: 'Заказ создан',
      preview: `Заказ ${d.order.number} на «${d.order.serviceTitle}» ожидает оплаты.`,
      body:
        h('Заказ создан') +
        p(`${escapeHtml(d.name)}, ваш заказ оформлен и ожидает оплаты. После оплаты средства будут защищены эскроу и переданы исполнителю только после приёмки работы.`) +
        orderCard(d.order) +
        button('Перейти к оплате', d.payUrl),
    }),
  };
}

export function newOrderExecutorEmail(d: { name: string; order: OrderEmailData; dashboardUrl: string }) {
  return {
    subject: `Новый заказ ${d.order.number}`,
    html: layout({
      title: 'Новый заказ',
      preview: `Поступил новый заказ на «${d.order.serviceTitle}».`,
      body:
        h('У вас новый заказ') +
        p(`${escapeHtml(d.name)}, по вашей услуге оформлен заказ. Он появится в работе после оплаты клиентом.`) +
        orderCard(d.order) +
        button('Открыть кабинет', d.dashboardUrl),
    }),
  };
}

export function orderPaidEmail(d: { name: string; order: OrderEmailData; isExecutor: boolean; url: string }) {
  return {
    subject: `Заказ ${d.order.number} оплачен`,
    html: layout({
      title: 'Заказ оплачен',
      preview: `Заказ ${d.order.number} оплачен.`,
      body:
        h('Оплата получена') +
        p(
          d.isExecutor
            ? `${escapeHtml(d.name)}, заказ оплачен — можно приступать к работе. Сумма к выплате заморожена на эскроу и поступит на баланс после приёмки.`
            : `${escapeHtml(d.name)}, оплата прошла успешно. Средства защищены эскроу и будут переданы исполнителю только после того, как вы примете работу.`,
        ) +
        orderCard(d.order) +
        button(d.isExecutor ? 'Открыть кабинет' : 'Мои заказы', d.url),
    }),
  };
}

export function orderCompletedEmail(d: { name: string; order: OrderEmailData; isExecutor: boolean; url: string }) {
  return {
    subject: `Заказ ${d.order.number} завершён`,
    html: layout({
      title: 'Заказ завершён',
      preview: `Заказ ${d.order.number} завершён.`,
      body:
        h('Заказ завершён') +
        p(
          d.isExecutor
            ? `${escapeHtml(d.name)}, клиент принял работу. Сумма к выплате переведена с эскроу на ваш доступный баланс.`
            : `${escapeHtml(d.name)}, вы приняли работу — спасибо! Средства переведены исполнителю. Будем рады вашему отзыву.`,
        ) +
        orderCard(d.order) +
        button(d.isExecutor ? 'Открыть кабинет' : 'Оставить отзыв', d.url),
    }),
  };
}

// --- утилиты экранирования ---
function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/"/g, '&quot;');
}
