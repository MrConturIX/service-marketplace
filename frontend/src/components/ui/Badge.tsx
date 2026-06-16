import { cn } from '@/lib/format';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'bg-black/5 text-ink/70',
  brand: 'bg-brand-light text-brand-dark',
  success: 'bg-emerald-100 text-emerald-700',
  warning: 'bg-amber-100 text-amber-700',
  danger: 'bg-red-100 text-red-700',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return <span className={cn('badge', TONES[tone], className)}>{children}</span>;
}

// Сопоставление статуса заказа с цветовым тоном
export function orderStatusTone(status: string): Tone {
  switch (status) {
    case 'COMPLETED':
    case 'PAID':
      return 'success';
    case 'IN_PROGRESS':
    case 'DELIVERED':
      return 'brand';
    case 'PENDING_PAYMENT':
      return 'warning';
    case 'DISPUTED':
    case 'CANCELLED':
    case 'REFUNDED':
      return 'danger';
    default:
      return 'neutral';
  }
}
