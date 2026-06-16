import { IsEmail, IsOptional, IsString, Length, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @MinLength(8)
  password: string;

  // 6-значный код TOTP, требуется если у пользователя включена 2FA
  @IsOptional()
  @IsString()
  @Length(6, 6)
  otp?: string;
}
