import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';

/**
 * Проверка обязательных секретов перед запуском.
 * В продакшене сервис НЕ должен стартовать с пустыми или дефолтными ключами —
 * это типичная причина утечек. В dev-режиме только предупреждаем.
 */
function assertEnv() {
  const required = ['JWT_ACCESS_SECRET', 'COOKIE_SECRET', 'TFA_ENC_KEY', 'DATABASE_URL'];
  const problems: string[] = [];
  for (const key of required) {
    const v = process.env[key];
    if (!v) problems.push(`${key}: не задан`);
    else if (v.includes('change_me') || v.length < 16)
      problems.push(`${key}: похоже на значение по умолчанию или слишком короткий`);
  }
  if (problems.length === 0) return;

  const msg =
    'Небезопасная конфигурация окружения:\n  - ' +
    problems.join('\n  - ') +
    '\nЗадайте надёжные значения в .env (например: openssl rand -hex 32).';

  if (process.env.NODE_ENV === 'production') {
    throw new Error(msg);
  }
  // eslint-disable-next-line no-console
  console.warn('\x1b[33m[ВНИМАНИЕ] ' + msg + '\x1b[0m');
}

async function bootstrap() {
  assertEnv();

  const app = await NestFactory.create(AppModule, {
    // включаем логи, для прод — winston/pino
    logger: ['error', 'warn', 'log'],
  });

  // --- Безопасность HTTP-заголовков (XSS, clickjacking и т.д.) ---
  app.use(
    helmet({
      contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  // --- Cookie (httpOnly refresh-токен + CSRF-токен) ---
  app.use(cookieParser(process.env.COOKIE_SECRET));

  // --- CORS: только доверенный фронтенд, разрешаем credentials ---
  app.enableCors({
    origin: (process.env.CORS_ORIGINS ?? 'http://localhost:3000').split(','),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  // --- Глобальная валидация и санитизация DTO (защита от мусора/инъекций) ---
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // выкидывает поля, которых нет в DTO
      forbidNonWhitelisted: true, // 400, если пришли лишние поля
      transform: true, // приведение типов согласно DTO
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new PrismaExceptionFilter());

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  // --- Swagger (OpenAPI) ---
  if (process.env.NODE_ENV !== 'production' || process.env.SWAGGER_ENABLED === 'true') {
    const config = new DocumentBuilder()
      .setTitle('Marketplace API')
      .setDescription('REST API маркетплейса услуг')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = process.env.PORT ?? 4000;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`API on http://localhost:${port}/api  |  docs: /api/docs`);
}
bootstrap();
