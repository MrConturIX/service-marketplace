'use client';

import Link from 'next/link';
import { Bell, Menu, Search, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth, hasRole } from '@/lib/auth-store';

export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/80 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white font-display font-bold">
            S
          </span>
          <span className="font-display text-lg font-bold tracking-tight">Servio</span>
        </Link>

        <nav className="ml-6 hidden items-center gap-1 md:flex">
          <Link href="/catalog" className="btn-ghost">
            Каталог
          </Link>
          <Link href="/#flow" className="btn-ghost">
            Как это работает
          </Link>
        </nav>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <button className="btn-ghost relative" aria-label="Уведомления">
                <Bell className="h-5 w-5" />
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent" />
              </button>
              {hasRole(user, 'ADMIN', 'SUPERADMIN') && (
                <Link href="/admin" className="btn-ghost">
                  Админка
                </Link>
              )}
              <Link href="/dashboard" className="btn-ghost">
                Кабинет
              </Link>
              <button onClick={() => void logout()} className="btn-primary">
                Выйти
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">
                Войти
              </Link>
              <Link href="/register" className="btn-primary">
                Начать
              </Link>
            </>
          )}
        </div>

        <button
          className="btn-ghost ml-auto md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Меню"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-black/5 bg-white md:hidden">
          <div className="container-page flex flex-col gap-1 py-3">
            <Link href="/catalog" className="btn-ghost justify-start">
              Каталог
            </Link>
            {user ? (
              <>
                <Link href="/dashboard" className="btn-ghost justify-start">
                  Кабинет
                </Link>
                <button onClick={() => void logout()} className="btn-primary">
                  Выйти
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="btn-ghost justify-start">
                  Войти
                </Link>
                <Link href="/register" className="btn-primary">
                  Начать
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
