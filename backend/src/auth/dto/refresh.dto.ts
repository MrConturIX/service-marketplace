import { IsOptional, IsString } from 'class-validator';

// refresh-токен обычно приходит в httpOnly cookie; поле оставлено для мобильных клиентов
export class RefreshDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
