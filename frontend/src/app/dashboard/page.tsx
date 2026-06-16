'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wallet2, Package, ArrowDownToLine, Mail } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Badge, orderStatusTone } from '@/components/ui/Badge';
import { apiGet, apiPost } from '@/lib/api';
import { formatMoney, formatDate, ORDER_STATUS_LABEL } from '@/lib/format';
import { useAuth, hasRole } from '@/lib/auth-store';
import type { Order, Payout, Wallet } from '@/types';

// Баннер для неподтверждённого email с повторной отправкой письма.
function VerifyEmailBanner({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const resend = async () => {
    setState('sending');
    try {
      await apiPost('/auth/resend-verification', {});
      setState('sent');
    } catch {
      setState('error');
    }
  };
  return (
    <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
      <Mail className="h-5 w-5 shrink-0 text-amber-600" />
      <div className="flex-1 text-sm text-amber-900">
        {state === 'sent'
          ? `Письмо отправлено на ${email}. Проверьте почту и перейдите по ссылке.`
          : `Подтвердите email (${email}), чтобы активировать аккаунт. Мы отправили ссылку при регистрации.`}
      </div>
      {state !== 'sent' && (
        <button
          onClick={resend}
          disabled={state === 'sending'}
          className="btn-ghost shrink-0 border border-amber-300 text-amber-900 disabled:opacity-60"
        >
          {state === 'sending' ? 'Отправляем…' : 'Отправить письмо повторно'}
        </button>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const isExecutor = hasRole(user, 'EXECUTOR');

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  const { data: orders } = useQuery({
    queryKey: ['my-orders', isExecutor],
    queryFn: () =>
      apiGet<Order[]>('/orders', { params: { as: isExecutor ? 'executor' : 'client' } }),
    enabled: !!user,
  });

  const { data: wallet } = useQuery({
    queryKey: ['wallet'],
    queryFn: () => apiGet<Wallet>('/payouts/wallet'),
    enabled: !!user && isExecutor,
  });

  const { data: payouts } = useQuery({
    queryKey: ['my-payouts'],
    queryFn: () => apiGet<Payout[]>('/payouts/mine'),
    enabled: !!user && isExecutor,
  });

  const [amount, setAmount] = useState('');
  const requestPayout = useMutation({
    mutationFn: () =>
      apiPost('/payouts', {
        amountCents: Math.round(parseFloat(amount || '0') * 100),
        method: 'STRIPE',
        // реквизиты получателя; в реале — подключённый Stripe-аккаунт исполнителя
        destination: {},
      }),
    onSuccess: () => {
      setAmount('');
      qc.invalidateQueries({ queryKey: ['wallet'] });
      qc.invalidateQueries({ queryKey: ['my-payouts'] });
    },
  });

  if (!user) return null;

  return (
    <>
      <Navbar />
      <div className="container-page py-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-3xl font-bold">Личный кабинет</h1>
            <p className="text-sm text-ink/60">
              {user.name ?? user.email} ·{' '}
              {isExecutor ? 'Исполнитель' : 'Клиент'}
            </p>
          </div>
        </div>

        {user.status === 'PENDING' && <VerifyEmailBanner email={user.email} />}

        {/* Карточки баланса для исполнителя */}
        {isExecutor && wallet && (
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="card p-5">
              <div className="flex items-center gap-2 text-sm text-ink/60">
                <Wallet2 className="h-4 w-4 text-brand" /> Доступно к выводу
              </div>
              <div className="mt-2 font-display text-2xl font-bold">
                {formatMoney(wallet.availableCents)}
              </div>
            </div>
            <div className="card p-5">
              <div className="flex items-center gap-2 text-sm text-ink/60">
                <Package className="h-4 w-4 text-accent" /> В заморозке (эскроу)
              </div>
              <div className="mt-2 font-display text-2xl font-bold">
                {formatMoney(wallet.pendingCents)}
              </div>
            </div>
            <div className="card flex flex-col p-5">
              <div className="flex items-center gap-2 text-sm text-ink/60">
                <ArrowDownToLine className="h-4 w-4 text-brand" /> Запросить вывод
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="input"
                />
                <button
                  onClick={() => requestPayout.mutate()}
                  disabled={requestPayout.isPending || !amount}
                  className="btn-primary shrink-0 disabled:opacity-50"
                >
                  Вывести
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Заказы */}
        <section className="mt-10">
          <h2 className="font-display text-xl font-bold">
            {isExecutor ? 'Входящие заказы' : 'Мои заказы'}
          </h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-black/5">
            <table className="w-full text-sm">
              <thead className="bg-black/[0.03] text-left text-ink/60">
                <tr>
                  <th className="px-4 py-3 font-medium">Заказ</th>
                  <th className="px-4 py-3 font-medium">Услуга</th>
                  <th className="px-4 py-3 font-medium">Сумма</th>
                  <th className="px-4 py-3 font-medium">Статус</th>
                  <th className="px-4 py-3 font-medium">Дата</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {orders?.length ? (
                  orders.map((o) => (
                    <tr key={o.id} className="hover:bg-brand-light/30">
                      <td className="px-4 py-3 font-mono text-xs">{o.orderNumber}</td>
                      <td className="px-4 py-3">{o.service.title}</td>
                      <td className="px-4 py-3 font-medium">{formatMoney(o.amountCents)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={orderStatusTone(o.status)}>
                          {ORDER_STATUS_LABEL[o.status] ?? o.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-ink/60">{formatDate(o.createdAt)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink/50">
                      Заказов пока нет.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* История выплат */}
        {isExecutor && (
          <section className="mt-10">
            <h2 className="font-display text-xl font-bold">История выплат</h2>
            <div className="mt-4 space-y-2">
              {payouts?.length ? (
                payouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-black/5 px-4 py-3 text-sm"
                  >
                    <span className="font-medium">{formatMoney(p.amountCents)}</span>
                    <span className="text-ink/50">{formatDate(p.createdAt)}</span>
                    <Badge
                      tone={
                        p.status === 'PAID'
                          ? 'success'
                          : p.status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {p.status}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-ink/50">Выплат пока не было.</p>
              )}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
