# ---------- build stage ----------
FROM node:20-alpine AS builder
WORKDIR /app

# Системные зависимости для сборки (на всякий случай для нативных модулей)
RUN apk add --no-cache python3 make g++ openssl

COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
# Генерация Prisma Client (скачивает движок для текущей платформы)
RUN npx prisma generate
COPY . .
RUN npm run build

# ---------- runtime stage ----------
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# openssl нужен Prisma в рантайме; включаем dev-зависимости,
# т.к. на старте используются prisma CLI и ts-node (миграции/сид).
RUN apk add --no-cache openssl
COPY package*.json ./
RUN npm ci

# Артефакты сборки и сгенерированный клиент
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/prisma ./prisma
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x docker-entrypoint.sh

EXPOSE 4000

# Проверка живости контейнера
HEALTHCHECK --interval=15s --timeout=4s --start-period=40s --retries=5 \
  CMD wget -qO- http://127.0.0.1:4000/api/v1/health > /dev/null 2>&1 || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
