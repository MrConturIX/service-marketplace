'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AxiosError } from 'axios';
import { apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

export default function LoginPage() {
  const router = useRouter();
  const establishSession = useAuth((s) => s.establishSession);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [needsOtp, setNeedsOtp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiPost<{ accessToken: string; roles: string[] }>('/auth/login', {
        email,
        password,
        otp: needsOtp ? otp : undefined,
      });
      await establishSession(res.accessToken);
      router.push('/dashboard');
    } catch (err) {
      const ax = err as AxiosError<{ message?: string }>;
      const msg = ax.response?.data?.message ?? '';
      // бэкенд сигнализирует, что нужен код 2FA
      if (ax.response?.status === 401 && /2fa|otp/i.test(msg)) {
        setNeedsOtp(true);
        setError('Введите код из приложения-аутентификатора.');
      } else if (msg === '2FA_SETUP_REQUIRED') {
        setError('Для администратора требуется настройка 2FA. Обратитесь к супер-админу.');
      } else {
        setError('Неверный email или пароль.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Левая панель-бренд */}
      <div className="hidden flex-col justify-between bg-brand p-12 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/15 font-display font-bold">
            S
          </span>
          <span className="font-display text-xl font-bold">Servio</span>
        </Link>
        <div>
          <h2 className="font-display text-3xl font-bold leading-tight">
            Сделки, которым доверяют тысячи клиентов
          </h2>
          <p className="mt-4 max-w-md text-white/80">
            Эскроу-оплата, проверенные исполнители и прозрачная комиссия. Войдите, чтобы продолжить.
          </p>
        </div>
        <span className="text-sm text-white/60">© {new Date().getFullYear()} Servio</span>
      </div>

      {/* Форма */}
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h1 className="font-display text-2xl font-bold">С возвращением</h1>
          <p className="mt-1 text-sm text-ink/60">Войдите в личный кабинет</p>

          {error && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {error}
            </div>
          )}

          <label className="mt-6 block text-sm font-medium">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input mt-1"
            placeholder="you@example.com"
          />

          <label className="mt-4 block text-sm font-medium">Пароль</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input mt-1"
            placeholder="••••••••"
          />

          {needsOtp && (
            <>
              <label className="mt-4 block text-sm font-medium">Код 2FA</label>
              <input
                inputMode="numeric"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="input mt-1 tracking-[0.3em]"
                placeholder="000000"
              />
            </>
          )}

          <button type="submit" disabled={busy} className="btn-primary mt-6 w-full disabled:opacity-60">
            {busy ? 'Входим…' : 'Войти'}
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-ink/40">
            <span className="h-px flex-1 bg-black/10" />
            или
            <span className="h-px flex-1 bg-black/10" />
          </div>

          {/* OAuth: редирект на бэкенд, который ведёт диалог с Google */}
          <a href={`${API_BASE}/api/v1/auth/google`} className="btn-ghost w-full border border-black/10">
            Продолжить с Google
          </a>

          <p className="mt-6 text-center text-sm text-ink/60">
            Нет аккаунта?{' '}
            <Link href="/register" className="font-semibold text-brand hover:underline">
              Зарегистрироваться
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
