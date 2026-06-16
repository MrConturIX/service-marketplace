import Link from 'next/link';
import { Star } from 'lucide-react';
import type { Service } from '@/types';
import { formatMoney } from '@/lib/format';

export function ServiceCard({ service }: { service: Service }) {
  const cover = service.images[0]?.url;
  return (
    <Link href={`/services/${service.slug}`} className="card group flex flex-col overflow-hidden">
      <div className="aspect-[16/10] w-full overflow-hidden bg-brand-light">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={service.title}
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="grid h-full place-items-center font-display text-3xl font-bold text-brand/30">
            {service.title.slice(0, 1)}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <span className="text-xs font-medium text-brand">{service.category.name}</span>
        <h3 className="line-clamp-2 font-semibold leading-snug">{service.title}</h3>

        <div className="mt-auto flex items-center gap-2 pt-2 text-sm text-ink/70">
          <span className="flex items-center gap-1">
            <Star className="h-4 w-4 fill-accent text-accent" />
            {service.ratingAvg.toFixed(1)}
          </span>
          <span className="text-ink/30">·</span>
          <span>{service.executor.name ?? 'Исполнитель'}</span>
        </div>

        <div className="flex items-baseline justify-between border-t border-black/5 pt-3">
          <span className="text-xs text-ink/50">от</span>
          <span className="font-display text-lg font-bold">{formatMoney(service.priceCents)}</span>
        </div>
      </div>
    </Link>
  );
}
