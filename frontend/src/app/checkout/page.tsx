'use client';

import { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Navbar } from '@/components/Navbar';

// Публикуемый ключ Stripe вшивается на сборке.
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '');

function PayForm({ orderId }: { orderId: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);

    // Подтверждаем оплату. Фактический перевод средств в эскроу
    // выполнит бэкенд при получении вебхука Stripe.
    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/dashboard`,
      },
      redirect: 'if_required',
    });

    if (stripeError) {
      setError(stripeError.message ?? 'Не удалось провести оплату.');
      setBusy(false);
      return;
    }
    // успех без редиректа — отправляем в кабинет
    router.push('/dashboard?paid=1');
  }

  return (
    <form onSubmit={pay} className="space-y-5">
      <PaymentElement />
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <button disabled={!stripe || busy} className="btn-primary w-full disabled:opacity-60">
        {busy ? 'Проводим оплату…' : 'Оплатить'}
      </button>
      <p className="flex items-center justify-center gap-1.5 text-xs text-ink/50">
        <ShieldCheck className="h-3.5 w-3.5" /> Платёж защищён эскроу. Деньги исполнителю — после
        приёмки.
      </p>
    </form>
  );
}

function CheckoutInner() {
  const params = useSearchParams();
  const clientSecret = params.get('cs');
  const orderId = params.get('orderId');

  if (!clientSecret || !orderId) {
    return (
      <div className="container-page py-20 text-center text-ink/60">
        Некорректная ссылка оплаты. Вернитесь в каталог и оформите заказ заново.
      </div>
    );
  }

  return (
    <div className="container-page max-w-lg py-12">
      <h1 className="font-display text-2xl font-bold">Оплата заказа</h1>
      <p className="mt-1 text-sm text-ink/60">Заказ {orderId}</p>
      <div className="card mt-6 p-6">
        <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: 'stripe' } }}>
          <PayForm orderId={orderId} />
        </Elements>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <>
      <Navbar />
      <Suspense
        fallback={
          <div className="grid place-items-center py-32">
            <Loader2 className="h-8 w-8 animate-spin text-brand" />
          </div>
        }
      >
        <CheckoutInner />
      </Suspense>
    </>
  );
}
