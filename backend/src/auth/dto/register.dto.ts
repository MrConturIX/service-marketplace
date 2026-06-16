import { IsEmail, IsIn, IsString, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email: string;

  // минимум 8 символов, хотя бы одна буква и цифра
  @MinLength(8)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Пароль должен содержать буквы и цифры',
  })
  password: string;

  @IsString()
  @MinLength(2)
  fullName: string;

  // клиент регистрируется как CLIENT или EXECUTOR (ADMIN назначается вручную)
  @IsIn(['CLIENT', 'EXECUTOR'])
  role: 'CLIENT' | 'EXECUTOR';
}
