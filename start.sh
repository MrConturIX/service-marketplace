#!/usr/bin/env bash
# Запуск Servio одной командой: ./start.sh
# Делает всё сам: создаёт .env с секретами и поднимает весь стек в Docker.
set -e
cd "$(dirname "$0")"

echo "=== Servio — автоматический запуск ==="

# 1. Проверяем Docker
if ! command -v docker >/dev/null 2>&1; then
  echo "❌ Docker не установлен."
  echo "   Установите Docker Desktop: https://www.docker.com/products/docker-desktop/"
  echo "   Затем запустите этот файл снова."
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "❌ Docker установлен, но не запущен. Откройте Docker Desktop и подождите, пока он стартует, затем повторите."
  exit 1
fi

# 2. Создаём .env с секретами (если ещё нет)
gen() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 32
  else
    LC_ALL=C tr -dc 'a-f0-9' < /dev/urandom | head -c 64
  fi
}
if [ ! -f .env ]; then
  echo "→ Создаю .env и генерирую секреты..."
  cp .env.example .env
  for key in JWT_ACCESS_SECRET COOKIE_SECRET TFA_ENC_KEY; do
    secret="$(gen)"
    if sed --version >/dev/null 2>&1; then
      sed -i "s|^${key}=.*|${key}=${secret}|" .env       # GNU sed (Linux)
    else
      sed -i '' "s|^${key}=.*|${key}=${secret}|" .env     # BSD sed (macOS)
    fi
  done
  echo "✓ .env готов (секреты сгенерированы автоматически)."
else
  echo "→ .env уже есть — использую его."
fi

# 3. Запуск
echo "→ Собираю и запускаю (первый раз это несколько минут)..."
docker compose up -d --build

echo ""
echo "✅ Готово!"
echo "   Сайт:    http://localhost:3000"
echo "   API:     http://localhost:4000/api/docs"
echo "   Админ:   admin@marketplace.local  /  Admin12345"
echo ""
echo "   Логи:        docker compose logs -f backend"
echo "   Остановить:  docker compose down"
