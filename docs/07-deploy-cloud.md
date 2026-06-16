# 07 — Деплой без Docker: Supabase + Render + Vercel

Эта схема разносит проект по трём управляемым сервисам:

| Часть | Где размещаем | Зачем |
|---|---|---|
| PostgreSQL | **Supabase** | управляемая база с бэкапами |
| Backend (NestJS) | **Render** (или Railway / Fly.io) | постоянный сервер: REST + WebSocket + вебхуки Stripe |
| Frontend (Next.js) | **Vercel** | хостинг и CDN для фронта |

> **Важно:** бэкенд **нельзя** разместить на Vercel — это serverless-платформа, а NestJS у нас постоянный сервер (WebSocket-чат, обработчик вебхуков). Vercel берёт только фронтенд. Supabase — только база.

Предварительно залейте проект в репозиторий GitHub.

---

## Шаг 1. База данных — Supabase

1. Создайте проект на [supabase.com](https://supabase.com), задайте пароль БД.
2. **Project Settings → Database → Connection string → URI**. Скопируйте строку и подставьте свой пароль вместо `[YOUR-PASSWORD]`. Получится вид:
   ```
   postgresql://postgres:ПАРОЛЬ@db.xxxxx.supabase.co:5432/postgres
   ```
3. Эта строка станет `DATABASE_URL` для бэкенда.

> Для одного backend-сервера прямого подключения (порт 5432) достаточно — оно работает и для приложения, и для применения схемы. Пул соединений (PgBouncer, порт 6543) нужен при serverless/множестве инстансов; тогда добавьте в `schema.prisma` `directUrl` для миграций.

---

## Шаг 2. Backend (NestJS) — Render

1. Render → **New → Web Service** → подключите репозиторий.
2. **Root Directory:** `backend`.
3. **Runtime:** выберите **Docker** (Render возьмёт `backend/Dockerfile`; entrypoint сам применит схему `prisma db push` и сид при первом старте).
   - Альтернатива без Docker (Runtime: Node):
     - Build: `npm install && npx prisma generate && npm run build`
     - Start: `npx prisma db push && npx prisma db seed && node dist/main.js`
4. **Environment variables** (Render → Environment):
   ```
   NODE_ENV=production
   DATABASE_URL=<строка из Supabase>
   JWT_ACCESS_SECRET=<openssl rand -hex 32>
   COOKIE_SECRET=<openssl rand -hex 32>
   TFA_ENC_KEY=<openssl rand -hex 32>
   CORS_ORIGINS=https://<ваш-проект>.vercel.app
   FRONTEND_URL=https://<ваш-проект>.vercel.app
   STRIPE_SECRET_KEY=...
   STRIPE_WEBHOOK_SECRET=...
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_CALLBACK_URL=https://<api>.onrender.com/api/v1/auth/google/callback
   SMTP_HOST=...
   SMTP_PORT=587
   SMTP_USER=...
   SMTP_PASS=...
   MAIL_FROM=Servio <no-reply@вашдомен>
   ```
   (Stripe/Google/SMTP можно добавить позже — без них сайт всё равно поднимется.)
5. Deploy. Render выдаст адрес вида `https://servio-api.onrender.com`. Проверьте: `https://servio-api.onrender.com/api/v1/health` → `{"status":"ok"}`.

---

## Шаг 3. Frontend (Next.js) — Vercel

1. Vercel → **Add New → Project** → импортируйте репозиторий.
2. **Root Directory:** `frontend` (Framework Preset определится как Next.js).
3. **Environment Variables:**
   ```
   API_PROXY_TARGET=https://servio-api.onrender.com
   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
   ```
   **`NEXT_PUBLIC_API_URL` оставьте пустым / не задавайте.**
4. Deploy. Получите `https://<ваш-проект>.vercel.app`.

### Почему так (важно для авторизации)

Refresh-токен хранится в `httpOnly`-cookie. Если фронт (Vercel) ходит напрямую на другой домен (Render), cookie между разными доменами **не отправится** (cross-site). Поэтому:

- `NEXT_PUBLIC_API_URL` пустой → фронт обращается к API относительным путём `/api/...` (тот же домен Vercel);
- `API_PROXY_TARGET` указывает Vercel, куда проксировать `/api` (на Render);
- для браузера всё выглядит как один домен → cookie работают, ничего в бэкенде менять не нужно.

---

## Шаг 4. Связать всё вместе

1. **CORS/Frontend URL на Render:** `CORS_ORIGINS` и `FRONTEND_URL` = адрес Vercel (`https://<проект>.vercel.app`). Пересоберите сервис.
2. **Stripe вебхук:** в дашборде Stripe создайте endpoint
   `https://servio-api.onrender.com/api/v1/payments/webhook/stripe`,
   скопируйте signing secret в `STRIPE_WEBHOOK_SECRET` на Render.
3. **Google OAuth:** добавьте redirect URI
   `https://servio-api.onrender.com/api/v1/auth/google/callback` в Google Cloud Console.
4. Откройте сайт Vercel, зарегистрируйтесь, проверьте `/catalog` и оформление заказа.

Админ из сида: `admin@marketplace.local` / `Admin12345` — **смените пароль**, включите 2FA.

---

## Частые проблемы

- **Не входит / разлогинивает сразу** — почти всегда cookie не проходят: проверьте, что `NEXT_PUBLIC_API_URL` на Vercel **пустой**, а `API_PROXY_TARGET` указывает на Render. Фронт должен дергать `/api/...`, а не домен Render напрямую (видно в Network браузера).
- **CORS-ошибка** — `CORS_ORIGINS` на Render не совпадает с доменом Vercel.
- **502 на холодном старте (Render free)** — бесплатный план засыпает; первый запрос будит сервер (несколько секунд).
- **Не приходят письма** — не заданы `SMTP_*` на Render (без них письма только логируются).
- **Ошибка миграции к Supabase** — используйте строку прямого подключения (порт 5432); при пуле (6543) добавьте `directUrl` в `schema.prisma`.

---

## Альтернатива всему серверу: Railway

Railway умеет поднять в одном проекте сразу PostgreSQL + backend (+ при желании frontend). Логика та же: backend как сервис с теми же переменными, фронт — на Vercel с `API_PROXY_TARGET` на адрес backend.
