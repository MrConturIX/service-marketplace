// Утилиты форматирования.

import { clsx, type ClassValue } from 'clsx';

export const cn = (...inputs: ClassValue[]) => clsx(inputs);

// Центы -> читаемая цена. По умолчанию USD; локаль ru-RU для разделителей.
export const formatMoney = (cents: number, currency = 'USD') =>
  new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' }).format(new Date(iso));

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );

// Человекочитаемые подписи статусов заказа
export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: 'Ожидает оплаты',
  PAID: 'Оплачен',
  IN_PROGRESS: 'В работе',
  DELIVERED: 'Сдан на проверку',
  COMPLETED: 'Завершён',
  DISPUTED: 'Спор',
  CANCELLED: 'Отменён',
  REFUNDED: 'Возврат',
};

export const PAYOUT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Ожидает',
  APPROVED: 'Одобрено',
  REJECTED: 'Отклонено',
  PAID: 'Выплачено',
};
