# 03 — REST API

Базовый префикс: **`/api/v1`**. Полный пример: `POST /api/v1/auth/login`.
Интерактивная документация (Swagger) после запуска: **`http://localhost:4000/api/docs`**.

## Аутентификация

- Защищённые эндпоинты требуют заголовок `Authorization: Bearer <access_token>`.
- Refresh-токен передаётся автоматически в `httpOnly` cookie; ручной заголовок не нужен.
- Эндпоинты, помеченные **🔓 public**, доступны без токена.
- 🔒 рядом с ролью — требуется соответствующая роль (RBAC).

Коды ответов: `200/201` — успех, `400` — ошибка валидации, `401` — не аутентифицирован, `403` — нет прав, `404` — не найдено, `409` — конфликт (напр., занятый email), `429` — превышен лимит запросов.

---

## Auth — `/auth`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| POST | `/auth/register` | 🔓 | Регистрация. Тело: `email`, `password`, `fullName`, `role` (`CLIENT`/`EXECUTOR`). Ставит refresh-cookie, возвращает `{ accessToken, roles }` |
| POST | `/auth/login` | 🔓 | Вход. Тело: `email`, `password`, `otp?` (6 цифр, если включена 2FA). Возвращает `{ accessToken, roles }` |
| POST | `/auth/refresh` | 🔓 | Обновление пары токенов по refresh-cookie. Ротация + reuse-detection |
| POST | `/auth/logout` | 🔓 | Отзыв текущего refresh-токена, очистка cookie |
| GET | `/auth/google` | 🔓 | Старт OAuth-входа через Google (редирект) |
| GET | `/auth/google/callback` | 🔓 | Callback Google, выдаёт токены |
| POST | `/auth/2fa/setup` | 🔒 auth | Генерация TOTP-секрета и QR-кода для привязки 2FA |
| POST | `/auth/2fa/confirm` | 🔒 auth | Подтверждение и включение 2FA (тело: `otp`) |
| POST | `/auth/verify-email` | 🔓 | Подтверждение email по токену из письма (тело: `token`) |
| POST | `/auth/resend-verification` | 🔒 auth | Повторно отправить письмо подтверждения email |
| GET | `/auth/me` | 🔒 auth | Профиль текущего пользователя (нормализованный, плоский массив `roles`) |

---

## Users — `/users`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| GET | `/users/me` | 🔒 auth | Полный профиль (включая кошелёк) |
| PATCH | `/users/me` | 🔒 auth | Обновление профиля (имя, био, навыки, аватар) |
| GET | `/users/:id` | 🔓 | Публичный профиль исполнителя |

---

## Categories — `/categories`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| GET | `/categories` | 🔓 | Дерево категорий (родители с вложенными подкатегориями) |
| POST | `/categories` | 🔒 ADMIN | Создать категорию |
| PATCH | `/categories/:id` | 🔒 ADMIN | Изменить категорию |

---

## Services — `/services`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| GET | `/services` | 🔓 | Каталог с фильтрами и пагинацией |
| GET | `/services/:idOrSlug` | 🔓 | Карточка услуги по id или slug |
| POST | `/services` | 🔒 EXECUTOR | Создать услугу (статус `PENDING_REVIEW`) |
| PATCH | `/services/:id` | 🔒 EXECUTOR | Изменить свою услугу |
| DELETE | `/services/:id` | 🔒 EXECUTOR | Архивировать свою услугу (мягкое удаление) |

**Query-параметры каталога** (`GET /services`): `q` (поиск по тексту), `categoryId`, `minPrice`, `maxPrice` (в центах), `minRating`, `sortBy` (`createdAt`/`price`/`rating`), `order` (`asc`/`desc`), `page`, `limit`.

Ответ — `{ items, total, page, limit, pages }`.

---

## Orders — `/orders`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| POST | `/orders` | 🔒 CLIENT | Создать заказ. Тело: `serviceId`, `requirements?`. Фиксирует снимок цены и комиссии |
| GET | `/orders?as=client\|executor` | 🔒 auth | Список заказов: как клиент или как исполнитель |
| POST | `/orders/:id/deliver` | 🔒 EXECUTOR | Сдать работу (перевод в `DELIVERED`) |
| POST | `/orders/:id/complete` | 🔒 CLIENT | Принять работу → релиз эскроу исполнителю (`COMPLETED`) |

---

## Payments — `/payments`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| POST | `/payments/checkout/:orderId` | 🔒 CLIENT | Создать/переиспользовать Stripe PaymentIntent. Возвращает `{ clientSecret, paymentId }` |
| POST | `/payments/webhook/stripe` | 🔓 | Вебхук Stripe (проверка подписи). Идемпотентно проводит оплату и удержание эскроу |

Оплата на фронте выполняется через Stripe Payment Element с полученным `clientSecret`; фактическое зачисление в эскроу делает обработчик вебхука.

---

## Payouts — `/payouts`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| GET | `/payouts/wallet` | 🔒 EXECUTOR | Баланс кошелька: `availableCents`, `pendingCents` |
| POST | `/payouts` | 🔒 EXECUTOR | Заявка на вывод. Тело: `amountCents`, `method`, `destination`. Резервирует средства из доступных |
| GET | `/payouts/mine` | 🔒 EXECUTOR | История своих выплат |
| GET | `/payouts?status=` | 🔒 ADMIN | Все заявки (с фильтром по статусу) |
| POST | `/payouts/:id/approve` | 🔒 ADMIN | Одобрить выплату (→ `PAID`, запись в журнал) |
| POST | `/payouts/:id/reject` | 🔒 ADMIN | Отклонить (возврат средств в доступные, запись в журнал) |

---

## Reviews — `/reviews`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| POST | `/reviews` | 🔒 CLIENT | Оставить отзыв на завершённый заказ (однократно). Пересчёт рейтингов |
| GET | `/reviews?serviceId=` | 🔓 | Отзывы по услуге |
| PATCH | `/reviews/:id/moderate` | 🔒 ADMIN | Модерация отзыва |

---

## Chat — `/chats` (+ WebSocket)

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| GET | `/chats` | 🔒 auth | Список чатов пользователя |
| GET | `/chats/:id/messages` | 🔒 auth | Сообщения чата |
| POST | `/chats/messages` | 🔒 auth | Отправить сообщение (REST-фолбэк) |

**WebSocket (Socket.IO)**: namespace `/chat`. JWT передаётся при рукопожатии. События: `chat:join` (подключиться к комнате заказа), `chat:message` (новое сообщение в реальном времени).

---

## Notifications — `/notifications`

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| GET | `/notifications` | 🔒 auth | Список уведомлений |
| GET | `/notifications/unread-count` | 🔒 auth | Количество непрочитанных |
| POST | `/notifications/read-all` | 🔒 auth | Отметить все прочитанными |

---

## Admin — `/admin` 🔒 ADMIN / SUPERADMIN

| Метод | Путь | Описание |
|---|---|---|
| GET | `/admin/dashboard` | Сводная статистика платформы |
| GET | `/admin/users?q=&page=` | Список пользователей с поиском |
| PATCH | `/admin/users/:id/status` | Блокировка/разблокировка пользователя |
| POST | `/admin/services/:id/moderate` | Одобрить/отклонить услугу |
| PATCH | `/admin/settings/:key` | Изменить настройку (напр., `platform_fee_percent`) |
| GET | `/admin/transactions?page=` | Журнал финансовых операций |
| GET | `/admin/logs?page=` | Журнал действий администраторов |

---

## Rate limiting

Глобально через `ThrottlerGuard`: короткое окно (≈5 запросов/сек) и среднее (≈100 запросов/мин) на IP. При превышении — `429 Too Many Requests`. Лимиты настраиваются в `app.module.ts`.

## Письма (email-уведомления)

Платформа отправляет письма автоматически (SMTP через nodemailer, настройки `SMTP_*` в `.env`). Если SMTP не настроен, письма логируются, а не отправляются (удобно для разработки). Отправка не блокирует основной запрос и не ломает его при ошибке.

События с письмами:
- **Регистрация** → приветственное письмо со ссылкой подтверждения email.
- **Создание заказа** → клиенту («ожидает оплаты») и исполнителю («новый заказ»); опционально копия на `ORDERS_NOTIFY_EMAIL`.
- **Оплата заказа** → клиенту и исполнителю.
- **Завершение заказа** (приёмка) → клиенту и исполнителю.
