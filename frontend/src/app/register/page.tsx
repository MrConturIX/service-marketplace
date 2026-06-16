'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AxiosError } from 'axios';
import { apiPost } from '@/lib/api';
import { useAuth } from '@/lib/auth-store';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

export default function RegisterPage() {
  const router = useRouter();
  const establishSession = useAuth((s) => s.establishSession);

  const [form, setForm] = useState({ fullName: '', email: '', password: '', role: 'CLIENT' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiPost<{ accessToken: string; roles: string[] }>('/auth/register', form);
      await establishSession(res.accessToken);
      router.push('/dashboard');
    } catch (err) {
      const ax = err as AxiosError<{ message?: string }>;
      setError(
        ax.response?.status === 409
          ? 'Пользователь с таким email уже существует.'
          : 'Не удалось зарегистрироваться. Проверьте данные.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-brand-light/30 p-6">
      <form onSubmit={submit} className="card w-full max-w-sm p-8">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white font-display font-bold">
            S
          </span>
          <span className="font-display text-lg font-bold">Servio</span>
        </Link>

        <h1 className="mt-6 font-display text-2xl font-bold">Создать аккаунт</h1>
        <p className="mt-1 text-sm text-ink/60">Бесплатно, без привязки карты</p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <label className="mt-5 block text-sm font-medium">Имя</label>
        <input required value={form.fullName} onChange={set('fullName')} className="input mt-1" />

        <label className="mt-4 block text-sm font-medium">Email</label>
        <input type="email" required value={form.email} onChange={set('email')} className="input mt-1" />

        <label className="mt-4 block text-sm font-medium">Пароль</label>
        <input
          type="password"
          required
          minLength={8}
          value={form.password}
          onChange={set('password')}
          className="input mt-1"
        />

        {/* Выбор роли регистрации */}
        <label className="mt-4 block text-sm font-medium">Я хочу</label>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {[
            { v: 'CLIENT', l: 'Покупать услуги' },
            { v: 'EXECUTOR', l: 'Продавать услуги' },
          ].map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setForm((f) => ({ ...f, role: o.v }))}
              className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                form.role === o.v
                  ? 'border-brand bg-brand-light text-brand-dark'
                  : 'border-black/10 text-ink/70 hover:border-black/20'
              }`}
            >
              {o.l}
            </button>
          ))}
        </div>

        <button type="submit" disabled={busy} className="btn-primary mt-6 w-full disabled:opacity-60">
          {busy ? 'Создаём…' : 'Зарегистрироваться'}
        </button>

        <a href={`${API_BASE}/api/v1/auth/google`} className="btn-ghost mt-3 w-full border border-black/10">
          Продолжить с Google
        </a>

        <p className="mt-6 text-center text-sm text-ink/60">
          Уже есть аккаунт?{' '}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Войти
          </Link>
        </p>
      </form>
    </div>
  );
}
