'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Star, Clock, ShieldCheck, Loader2 } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Badge } from '@/components/ui/Badge';
import { apiGet, apiPost } from '@/lib/api';
import { formatMoney } from '@/lib/format';
import { useAuth } from '@/lib/auth-store';
import type { Review, Service } from '@/types';

export default function ServiceDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [activeImg, setActiveImg] = useState(0);

  const { data: service, isLoading } = useQuery({
    queryKey: ['service', slug],
    queryFn: () => apiGet<Service>(`/services/${slug}`),
  });

  const { data: reviews } = useQuery({
    queryKey: ['service-reviews', service?.id],
    queryFn: () => apiGet<Review[]>('/reviews', { params: { serviceId: service!.id } }),
    enabled: !!service,
  });

  // Оформление заказа в два шага (соответствует API):
  // 1) POST /orders            — создаём заказ (статус PENDING_PAYMENT)
  // 2) POST /payments/checkout — получаем clientSecret Stripe PaymentIntent
  // затем переходим на страницу оплаты, где монтируется Stripe Payment Element.
  const order = useMutation({
    mutationFn: async () => {
      const created = await apiPost<{ id: string }>('/orders', { serviceId: service!.id });
      const pay = await apiPost<{ clientSecret: string; paymentId: string }>(
        `/payments/checkout/${created.id}`,
      );
      return { orderId: created.id, clientSecret: pay.clientSecret };
    },
    onSuccess: ({ orderId, clientSecret }) => {
      const params = new URLSearchParams({ orderId, cs: clientSecret });
      router.push(`/checkout?${params.toString()}`);
    },
  });

  function handleOrder() {
    if (!user) {
      router.push('/login');
      return;
    }
    order.mutate();
  }

  if (isLoading || !service) {
    return (
      <>
        <Navbar />
        <div className="container-page grid place-items-center py-32">
          <Loader2 className="h-8 w-8 animate-spin text-brand" />
        </div>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container-page py-10">
        <nav className="mb-6 text-sm text-ink/50">
          <span>{service.category.name}</span> <span className="mx-1">/</span>{' '}
          <span className="text-ink/70">{service.title}</span>
        </nav>

        <div className="grid gap-10 lg:grid-cols-3">
          {/* Левая колонка — контент */}
          <div className="lg:col-span-2">
            <div className="overflow-hidden rounded-2xl bg-brand-light">
              {service.images[activeImg]?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={service.images[activeImg].url}
                  alt={service.title}
                  className="aspect-[16/9] w-full object-cover"
                />
              ) : (
                <div className="grid aspect-[16/9] place-items-center font-display text-6xl font-bold text-brand/30">
                  {service.title.slice(0, 1)}
                </div>
              )}
            </div>

            {service.images.length > 1 && (
              <div className="mt-3 flex gap-2">
                {service.images.map((img, i) => (
                  <button
                    key={img.id}
                    onClick={() => setActiveImg(i)}
                    className={`h-16 w-24 overflow-hidden rounded-lg border-2 ${
                      i === activeImg ? 'border-brand' : 'border-transparent'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <h1 className="mt-8 font-display text-3xl font-bold">{service.title}</h1>
            <div className="mt-3 flex items-center gap-3 text-sm text-ink/70">
              <span className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-accent text-accent" />
                {service.ratingAvg.toFixed(1)} ({service.ratingCount})
              </span>
              <Badge tone="brand">{service.category.name}</Badge>
            </div>

            <div className="prose prose-sm mt-6 max-w-none whitespace-pre-line text-ink/80">
              {service.description}
            </div>

            {/* Отзывы */}
            <section className="mt-12">
              <h2 className="font-display text-xl font-bold">Отзывы</h2>
              <div className="mt-4 space-y-4">
                {reviews?.length ? (
                  reviews.map((r) => (
                    <div key={r.id} className="card p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{r.author.name ?? 'Клиент'}</span>
                        <span className="flex items-center gap-1 text-sm">
                          <Star className="h-4 w-4 fill-accent text-accent" />
                          {r.rating}
                        </span>
                      </div>
                      {r.comment && <p className="mt-2 text-sm text-ink/70">{r.comment}</p>}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-ink/50">Пока нет отзывов.</p>
                )}
              </div>
            </section>
          </div>

          {/* Правая колонка — карточка заказа (sticky) */}
          <aside className="lg:col-span-1">
            <div className="card sticky top-20 p-6">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink/50">Стоимость</span>
                <span className="font-display text-3xl font-bold">
                  {formatMoney(service.priceCents)}
                </span>
              </div>

              <div className="mt-4 space-y-3 text-sm">
                <div className="flex items-center gap-2 text-ink/70">
                  <Clock className="h-4 w-4 text-brand" />
                  Срок выполнения: {service.deliveryDays} дн.
                </div>
                <div className="flex items-center gap-2 text-ink/70">
                  <ShieldCheck className="h-4 w-4 text-brand" />
                  Эскроу-защита платежа
                </div>
              </div>

              <button
                onClick={handleOrder}
                disabled={order.isPending}
                className="btn-primary mt-6 w-full disabled:opacity-60"
              >
                {order.isPending ? 'Создаём заказ…' : 'Заказать'}
              </button>
              {order.isError && (
                <p className="mt-2 text-center text-xs text-red-600">
                  Не удалось создать заказ. Попробуйте позже.
                </p>
              )}

              {/* Исполнитель */}
              <div className="mt-6 flex items-center gap-3 border-t border-black/5 pt-6">
                <div className="grid h-11 w-11 place-items-center rounded-full bg-brand-light font-semibold text-brand">
                  {(service.executor.name ?? 'И').slice(0, 1)}
                </div>
                <div>
                  <div className="font-medium">{service.executor.name ?? 'Исполнитель'}</div>
                  <div className="flex items-center gap-1 text-xs text-ink/60">
                    <Star className="h-3 w-3 fill-accent text-accent" />
                    {service.executor.ratingAvg.toFixed(1)}
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
