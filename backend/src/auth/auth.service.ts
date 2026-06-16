import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';

import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

// время жизни токенов
const ACCESS_TTL = '15m';
const REFRESH_TTL_DAYS = 30;
const EMAIL_VERIFY_TTL = '2d';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private mail: MailService,
  ) {}

  // ---------------------------------------------------------------------------
  //  Подтверждение email (через подписанный JWT, без отдельной таблицы токенов)
  // ---------------------------------------------------------------------------
  private signEmailVerifyToken(userId: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, typ: 'verify' },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: EMAIL_VERIFY_TTL },
    );
  }

  private async sendVerificationEmail(userId: string, email: string, name: string) {
    const token = await this.signEmailVerifyToken(userId);
    const base = process.env.FRONTEND_URL || 'http://localhost:3000';
    const verifyUrl = `${base}/verify-email?token=${encodeURIComponent(token)}`;
    // fire-and-forget: ошибка почты не должна влиять на регистрацию
    void this.mail.sendWelcome(email, name, verifyUrl);
  }

  /** Подтвердить email по токену из письма. */
  async verifyEmail(token: string) {
    let payload: { sub?: string; typ?: string };
    try {
      payload = await this.jwt.verifyAsync(token, { secret: process.env.JWT_ACCESS_SECRET });
    } catch {
      throw new BadRequestException('Ссылка недействительна или истекла');
    }
    if (payload.typ !== 'verify' || !payload.sub) {
      throw new BadRequestException('Некорректный токен подтверждения');
    }
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new BadRequestException('Пользователь не найден');
    if (user.emailVerifiedAt) return { verified: true, alreadyVerified: true };

    await this.prisma.user.update({
      where: { id: user.id },
      data: { emailVerifiedAt: new Date(), status: 'ACTIVE' },
    });
    return { verified: true, alreadyVerified: false };
  }

  /** Повторно отправить письмо подтверждения текущему пользователю. */
  async resendVerification(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.emailVerifiedAt) return { sent: false, alreadyVerified: true };
    await this.sendVerificationEmail(user.id, user.email, user.fullName);
    return { sent: true, alreadyVerified: false };
  }

  // ---------------------------------------------------------------------------
  //  Текущий пользователь — нормализованный профиль (плоский массив ролей).
  //  Единый источник данных о себе для фронтенда (GET /auth/me).
  // ---------------------------------------------------------------------------
  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        avatarUrl: true,
        headline: true,
        bio: true,
        status: true,
        ratingAvg: true,
        ratingCount: true,
        twoFactorEnabled: true,
        createdAt: true,
        roles: { select: { role: { select: { name: true } } } },
      },
    });
    // приводим к плоскому виду, удобному клиенту
    const { fullName, roles, ...rest } = user;
    return {
      ...rest,
      name: fullName,
      roles: roles.map((r) => r.role.name),
    };
  }

  // ---------------------------------------------------------------------------
  //  Регистрация (email + пароль)
  // ---------------------------------------------------------------------------
  async register(dto: RegisterDto, meta: { ip?: string; ua?: string }) {
    // bcrypt: соль генерируется автоматически, cost-фактор 12
    const passwordHash = await bcrypt.hash(dto.password, 12);

    const role = await this.prisma.role.findUniqueOrThrow({
      where: { name: dto.role },
    });

    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash,
        fullName: dto.fullName,
        status: 'PENDING', // до подтверждения email
        roles: { create: { roleId: role.id } },
        // у исполнителя сразу заводим кошелёк
        ...(dto.role === 'EXECUTOR'
          ? { wallet: { create: {} } }
          : {}),
      },
      include: { roles: { include: { role: true } } },
    });

    // приветственное письмо со ссылкой подтверждения email (не блокирует ответ)
    await this.sendVerificationEmail(user.id, user.email, user.fullName);
    return this.issueTokens(user.id, user.email, [dto.role], meta);
  }

  // ---------------------------------------------------------------------------
  //  Логин (+ проверка 2FA)
  // ---------------------------------------------------------------------------
  async login(dto: LoginDto, meta: { ip?: string; ua?: string }) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
      include: { roles: { include: { role: true } } },
    });

    // одинаковый ответ для «нет юзера» и «неверный пароль» — не палим существование email
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Неверный email или пароль');
    }
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Неверный email или пароль');

    if (user.status === 'BLOCKED') {
      throw new ForbiddenException('Аккаунт заблокирован');
    }

    const roles = user.roles.map((r) => r.role.name);
    const isAdmin = roles.includes('ADMIN') || roles.includes('SUPERADMIN');

    // Админам 2FA обязательна. Если ещё не настроена — заставляем настроить.
    if (isAdmin && !user.twoFactorEnabled) {
      throw new ForbiddenException('2FA_SETUP_REQUIRED');
    }

    if (user.twoFactorEnabled) {
      if (!dto.otp) throw new UnauthorizedException('OTP_REQUIRED');
      const valid = authenticator.verify({
        token: dto.otp,
        secret: this.decryptSecret(user.twoFactorSecret!),
      });
      if (!valid) throw new UnauthorizedException('Неверный код 2FA');
    }

    return this.issueTokens(user.id, user.email, roles, meta);
  }

  // ---------------------------------------------------------------------------
  //  Вход / привязка через Google
  // ---------------------------------------------------------------------------
  async loginWithGoogle(
    g: { providerId: string; email: string; fullName: string; avatarUrl?: string },
    meta: { ip?: string; ua?: string },
  ) {
    let user = await this.prisma.user.findUnique({
      where: { email: g.email.toLowerCase() },
      include: { roles: { include: { role: true } } },
    });

    if (!user) {
      const clientRole = await this.prisma.role.findUniqueOrThrow({
        where: { name: 'CLIENT' },
      });
      user = await this.prisma.user.create({
        data: {
          email: g.email.toLowerCase(),
          fullName: g.fullName,
          avatarUrl: g.avatarUrl,
          provider: 'GOOGLE',
          providerId: g.providerId,
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
          roles: { create: { roleId: clientRole.id } },
        },
        include: { roles: { include: { role: true } } },
      });
    }

    const roles = user.roles.map((r) => r.role.name);
    return this.issueTokens(user.id, user.email, roles, meta);
  }

  // ---------------------------------------------------------------------------
  //  Ротация refresh-токена (one-time use)
  // ---------------------------------------------------------------------------
  async refresh(rawToken: string, meta: { ip?: string; ua?: string }) {
    const tokenHash = this.sha256(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { roles: { include: { role: true } } } } },
    });

    // токен не найден / истёк / уже отозван → отказ
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      // если токен переиспользуют после отзыва — это потенциальная кража, рвём всю сессию
      if (stored?.revokedAt) {
        await this.prisma.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      throw new UnauthorizedException('Сессия недействительна, войдите заново');
    }

    // отзываем текущий и выдаём новую пару (rotation)
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const roles = stored.user.roles.map((r) => r.role.name);
    return this.issueTokens(stored.user.id, stored.user.email, roles, meta, stored.id);
  }

  async logout(rawToken?: string) {
    if (!rawToken) return { ok: true };
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: this.sha256(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  //  2FA: генерация секрета + QR, подтверждение включения
  // ---------------------------------------------------------------------------
  async setupTwoFactor(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = authenticator.generateSecret();
    const otpauth = authenticator.keyuri(user.email, 'Marketplace', secret);

    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: this.encryptSecret(secret) },
    });

    const qrDataUrl = await QRCode.toDataURL(otpauth);
    return { qrDataUrl, manualKey: secret };
  }

  async confirmTwoFactor(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.twoFactorSecret) throw new ForbiddenException('Сначала вызовите setup');

    const valid = authenticator.verify({
      token: code,
      secret: this.decryptSecret(user.twoFactorSecret),
    });
    if (!valid) throw new UnauthorizedException('Неверный код');

    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true },
    });
    return { enabled: true };
  }

  // ---------------------------------------------------------------------------
  //  Внутреннее: выпуск access + refresh
  // ---------------------------------------------------------------------------
  private async issueTokens(
    userId: string,
    email: string,
    roles: string[],
    meta: { ip?: string; ua?: string },
    replacedId?: string,
  ) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, email, roles },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: ACCESS_TTL },
    );

    // refresh-токен — случайная строка; в БД храним только её sha256-хэш
    const rawRefresh = randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 86_400_000);

    const created = await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.sha256(rawRefresh),
        userAgent: meta.ua,
        ip: meta.ip,
        expiresAt,
      },
    });
    if (replacedId) {
      await this.prisma.refreshToken.update({
        where: { id: replacedId },
        data: { replacedBy: created.id },
      });
    }

    return { accessToken, refreshToken: rawRefresh, roles };
  }

  // --- helpers ---
  private sha256(v: string) {
    return createHash('sha256').update(v).digest('hex');
  }

  // ВНИМАНИЕ: упрощённый XOR-«шифр» только для примера.
  // В проде используйте KMS / libsodium / AES-256-GCM с ключом из секрет-менеджера.
  private encryptSecret(secret: string) {
    const key = process.env.TFA_ENC_KEY ?? 'dev-key';
    return Buffer.from(secret)
      .map((b, i) => b ^ key.charCodeAt(i % key.length))
      .toString('base64');
  }
  private decryptSecret(enc: string) {
    const key = process.env.TFA_ENC_KEY ?? 'dev-key';
    return Buffer.from(
      Buffer.from(enc, 'base64').map((b, i) => b ^ key.charCodeAt(i % key.length)),
    ).toString();
  }
}
