# 05 — Запуск через Docker

Весь стек поднимается одной командой через Docker Compose: база данных, кэш, бэкенд и фронтенд.

## Требования

- **Docker** 24+ и **Docker Compose** v2 (`docker compose`, не `docker-compose`).
- Свободные порты: `3000` (фронтенд), `4000` (API), `5432` (PostgreSQL), `6379` (Redis).

## Быстрый старт

```bash
# 1. Перейти в корень проекта
cd service-marketplace

# 2. Создать файл окружения из примера и заполнить секреты
cp .env.example .env
#   как минимум задайте: JWT_ACCESS_SECRET, COOKIE_SECRET, TFA_ENC_KEY
#   (быстрая генерация:  openssl rand -hex 32)
#   для платежей и OAuth — ключи Stripe и Google

# 3. Собрать и запустить
docker compose up -d --build

# 4. Посмотреть логи (по желанию)
docker compose logs -f backend
```

После старта:
- Фронтенд — **http://localhost:3000**
- API — **http://localhost:4000/api/v1**
- Swagger — **http://localhost:4000/api/docs**

При первом запуске контейнер бэкенда автоматически применяет миграции Prisma и выполняет сид (создаются роли, категории, настройка комиссии и учётная запись администратора).

## Учётная запись администратора (из сида)

```
email:    admin@marketplace.local
пароль:   Admin12345
```

> ⚠️ Обязательно смените пароль и данные администратора перед любым публичным развёртыванием. Для входа администратора потребуется настроить 2FA.

## Полезные команды

```bash
# Остановить всё
docker compose down

# Остановить и удалить данные (БД и Redis) — чистый старт
docker compose down -v

# Перезапустить только бэкенд после изменений
docker compose up -d --build backend

# Применить миграции вручную внутри контейнера
docker compose exec backend npx prisma migrate deploy

# Повторно прогнать сид
docker compose exec backend npx prisma db seed

# Открыть psql в контейнере БД
docker compose exec postgres psql -U marketplace -d marketplace
```

## Сервисы Compose

| Сервис | Образ | Порт | Назначение |
|---|---|---|---|
| `postgres` | postgres:16-alpine | 5432 | Основная БД (том `pgdata`) |
| `redis` | redis:7-alpine | 6379 | Кэш, лимиты, сессии (том `redisdata`) |
| `backend` | сборка `./backend` | 4000 | NestJS REST API |
| `frontend` | сборка `./frontend` | 3000 | Next.js |

У `postgres` и `redis` настроены healthcheck'и; `backend` стартует только после того, как они станут готовы.

## Локальный запуск без Docker (для разработки)

```bash
# --- Backend ---
cd backend
npm install
cp ../.env.example .env        # поправьте DATABASE_URL на localhost
npx prisma migrate dev
npm run prisma:seed
npm run start:dev              # http://localhost:4000

# --- Frontend (в отдельном терминале) ---
cd frontend
npm install
cp .env.local.example .env.local
npm run dev                    # http://localhost:3000
```

При локальном запуске замените в строке `DATABASE_URL` хост `postgres` на `localhost`, а `REDIS_URL` — на `redis://localhost:6379`.

## Переменные окружения

Полный список с пояснениями — в файле `.env.example`. Ключевые группы: подключение к БД и Redis, секреты JWT/cookie/2FA, разрешённые CORS-origin, ключи Stripe и PayPal, учётные данные Google OAuth.

## Частые проблемы

- **Порт занят** — освободите порт или измените маппинг в `docker-compose.yml`.
- **Backend падает на старте** — проверьте, что заданы `JWT_ACCESS_SECRET`, `COOKIE_SECRET`, `TFA_ENC_KEY` и доступна БД (healthcheck `postgres`).
- **Фронтенд не видит API** — убедитесь, что `NEXT_PUBLIC_API_URL` указывает на адрес бэкенда; эта переменная вшивается при сборке образа.
- **Не приходят вебхуки Stripe** — для локальной разработки используйте `stripe listen --forward-to localhost:4000/api/v1/payments/webhook/stripe`.
