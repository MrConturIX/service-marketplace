'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, ShieldCheck, Wallet2, MessagesSquare } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { ServiceCard } from '@/components/ServiceCard';
import { apiGet } from '@/lib/api';
import type { Category, Paginated, Service } from '@/types';

const SORTS = [
  { value: 'createdAt', label: 'Новизне' },
  { value: 'price', label: 'Цене' },
  { value: 'rating', label: 'Рейтингу' },
] as const;

export default function CatalogPage() {
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [page, setPage] = useState(1);

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiGet<Category[]>('/categories'),
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['services', { q, categoryId, sortBy, page }],
    queryFn: () =>
      apiGet<Paginated<Service>>('/services', {
        params: { q: q || undefined, categoryId: categoryId || undefined, sortBy, page, limit: 12 },
      }),
  });

  return (
    <>
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-light/60 to-white">
        <div className="container-page py-16 sm:py-24">
          <div className="max-w-2xl">
            <span className="badge bg-white text-brand shadow-sm">Маркетплейс услуг нового поколения</span>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Найдите специалиста <span className="text-brand">за минуты</span>, а не недели
            </h1>
            <p className="mt-5 text-lg text-ink/70">
              Дизайн, разработка, тексты, маркетинг и ещё сотни услуг. Безопасные сделки с
              эскроу-оплатой и проверенными исполнителями.
            </p>

            {/* Поисковая строка */}
            <div className="mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-black/10 bg-white p-2 shadow-sm">
              <Search className="ml-2 h-5 w-5 text-ink/40" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Например: лендинг на Next.js"
                className="flex-1 bg-transparent px-2 py-2 text-sm outline-none"
              />
              <button className="btn-primary">Искать</button>
            </div>
          </div>

          {/* Преимущества */}
          <div className="mt-12 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, t: 'Эскроу-защита', d: 'Деньги исполнителю — только после приёмки' },
              { icon: Wallet2, t: 'Прозрачная комиссия', d: 'Никаких скрытых платежей' },
              { icon: MessagesSquare, t: 'Чат и уведомления', d: 'Общайтесь прямо в сделке' },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-semibold">{t}</div>
                  <div className="text-sm text-ink/60">{d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Каталог */}
      <section id="catalog" className="container-page py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold">Каталог услуг</h2>
            <p className="text-sm text-ink/60">
              {data ? `${data.total} предложений` : 'Загружаем предложения…'}
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <span className="text-ink/50">Сортировать по:</span>
            {SORTS.map((s) => (
              <button
                key={s.value}
                onClick={() => setSortBy(s.value)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  sortBy === s.value ? 'bg-brand text-white' : 'text-ink/70 hover:bg-brand-light'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Категории-чипсы */}
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            onClick={() => {
              setCategoryId(null);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              !categoryId ? 'bg-ink text-white' : 'bg-black/5 text-ink/70 hover:bg-black/10'
            }`}
          >
            Все
          </button>
          {categories?.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setCategoryId(c.id);
                setPage(1);
              }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                categoryId === c.id ? 'bg-ink text-white' : 'bg-black/5 text-ink/70 hover:bg-black/10'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Сетка */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading &&
            Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="card h-72 animate-pulse bg-black/5" />
            ))}

          {isError && (
            <div className="col-span-full rounded-2xl border border-red-100 bg-red-50 p-6 text-red-700">
              Не удалось загрузить услуги. Убедитесь, что бэкенд запущен на{' '}
              <code>NEXT_PUBLIC_API_URL</code>.
            </div>
          )}

          {data?.items.map((s) => (
            <ServiceCard key={s.id} service={s} />
          ))}

          {data && data.items.length === 0 && (
            <div className="col-span-full rounded-2xl border border-black/5 bg-brand-light/40 p-10 text-center text-ink/60">
              По вашему запросу ничего не найдено.
            </div>
          )}
        </div>

        {/* Пагинация */}
        {data && data.pages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="btn-ghost disabled:opacity-40"
            >
              Назад
            </button>
            <span className="text-sm text-ink/60">
              {page} / {data.pages}
            </span>
            <button
              disabled={page >= data.pages}
              onClick={() => setPage((p) => p + 1)}
              className="btn-ghost disabled:opacity-40"
            >
              Вперёд
            </button>
          </div>
        )}
      </section>

      <footer className="border-t border-black/5 bg-brand-light/30">
        <div className="container-page flex flex-col items-center justify-between gap-3 py-8 text-sm text-ink/60 sm:flex-row">
          <span>© {new Date().getFullYear()} Servio. Демонстрационный каркас.</span>
          <span>Next.js · NestJS · PostgreSQL · Prisma</span>
        </div>
      </footer>
    </>
  );
}
