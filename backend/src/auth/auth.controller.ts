import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';

import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyTwoFactorDto } from './dto/two-factor.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

const REFRESH_COOKIE = 'refresh_token';
const cookieOpts = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/api/v1/auth',
  maxAge: 30 * 86_400_000,
};

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  private meta(req: Request) {
    return { ip: req.ip, ua: req.get('user-agent') ?? undefined };
  }

  @Public()
  @Post('register')
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { accessToken, refreshToken, roles } = await this.auth.register(dto, this.meta(req));
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOpts);
    return { accessToken, roles };
  }

  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { accessToken, refreshToken, roles } = await this.auth.login(dto, this.meta(req));
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOpts);
    return { accessToken, roles };
  }

  @Public()
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
    const { accessToken, refreshToken, roles } = await this.auth.refresh(token, this.meta(req));
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOpts);
    return { accessToken, roles };
  }

  @Public()
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    res.clearCookie(REFRESH_COOKIE, { path: cookieOpts.path });
    return { ok: true };
  }

  // --- Google OAuth ---
  @Public()
  @Get('google')
  @UseGuards(AuthGuard('google'))
  googleStart() {
    /* редирект на Google делает passport */
  }

  @Public()
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const { accessToken, refreshToken } = await this.auth.loginWithGoogle(req.user as any, this.meta(req));
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOpts);
    // отдаём управление фронту с access-токеном
    res.redirect(`${process.env.FRONTEND_URL}/auth/callback#token=${accessToken}`);
  }

  // --- 2FA ---
  @ApiBearerAuth()
  @Post('2fa/setup')
  setup2fa(@CurrentUser('id') userId: string) {
    return this.auth.setupTwoFactor(userId);
  }

  @ApiBearerAuth()
  @Post('2fa/confirm')
  confirm2fa(@CurrentUser('id') userId: string, @Body() dto: VerifyTwoFactorDto) {
    return this.auth.confirmTwoFactor(userId, dto.code);
  }

  @ApiBearerAuth()
  @Public()
  @Post('verify-email')
  verifyEmail(@Body('token') token: string) {
    return this.auth.verifyEmail(token);
  }

  @Post('resend-verification')
  resendVerification(@CurrentUser('id') userId: string) {
    return this.auth.resendVerification(userId);
  }

  @Get('me')
  me(@CurrentUser('id') userId: string) {
    return this.auth.me(userId);
  }
}
