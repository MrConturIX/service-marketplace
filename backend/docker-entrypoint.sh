#!/bin/sh
set -e

echo "==> Servio API: подготовка базы данных"

# Если есть готовые миграции — применяем их (продакшен-путь).
# Иначе синхронизируем схему напрямую (db push) — удобно для первого запуска.
if [ -d prisma/migrations ] && [ -n "$(ls -A prisma/migrations 2>/dev/null | grep -v migration_lock.toml || true)" ]; then
  echo "==> Применяю миграции (prisma migrate deploy)"
  npx prisma migrate deploy
else
  echo "==> Синхронизирую схему (prisma db push)"
  npx prisma db push --skip-generate
fi

echo "==> Заполняю базовые данные (роли, категории, настройки, админ)"
npx prisma db seed || echo "(сид пропущен или уже применён — продолжаю)"

echo "==> Запускаю Servio API"
exec node dist/main.js
