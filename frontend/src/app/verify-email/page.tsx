'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { apiPost } from '@/lib/api';

type State = 'loading' | 'ok' | 'already' | 'error';

function VerifyInner() {
  const params = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<State>('loading');
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!token) {
      setState('error');
      return;
    }
    apiPost<{ verified: boolean; alreadyVerified: boolean }>('/auth/verify-email', { token })
      .then((res) => setState(res.alreadyVerified ? 'already' : 'ok'))
      .catch(() => setState('error'));
  }, [token]);

  return (
    <div className="grid min-h-screen place-items-center bg-brand-light/30 p-6">
      <div className="card w-full max-w-sm p-8 text-center">
        <Link href="/" className="mb-6 inline-flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white font-display font-bold">
            S
          </span>
          <span className="font-display text-lg font-bold">Servio</span>
        </Link>

        {state === 'loading' && (
          <>
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand" />
            <p className="mt-4 text-sm text-ink/60">Подтверждаем ваш email…</p>
          </>
        )}

        {(state === 'ok' || state === 'already') && (
          <>
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <h1 className="mt-4 font-display text-xl font-bold">
              {state === 'already' ? 'Email уже подтверждён' : 'Email подтверждён!'}
            </h1>
            <p className="mt-2 text-sm text-ink/60">
              Аккаунт активен. Теперь вам доступны все возможности платформы.
            </p>
            <Link href="/dashboard" className="btn-primary mt-6 w-full">
              Перейти в кабинет
            </Link>
          </>
        )}

        {state === 'error' && (
          <>
            <XCircle className="mx-auto h-12 w-12 text-red-500" />
            <h1 className="mt-4 font-display text-xl font-bold">Не удалось подтвердить</h1>
            <p className="mt-2 text-sm text-ink/60">
              Ссылка недействительна или истекла. Войдите и запросите письмо повторно из кабинета.
            </p>
            <Link href="/login" className="btn-primary mt-6 w-full">
              Войти
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand" />
        </div>
      }
    >
      <VerifyInner />
    </Suspense>
  );
}
