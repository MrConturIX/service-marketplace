import { IsInt, IsString, MaxLength, Min, MinLength, IsUUID } from 'class-validator';

export class CreateServiceDto {
  @IsString() @MinLength(5) @MaxLength(120)
  title: string;

  @IsString() @MinLength(20) @MaxLength(5000)
  description: string;

  @IsUUID()
  categoryId: string;

  // цена в центах, минимум 1.00
  @IsInt() @Min(100)
  priceCents: number;

  @IsInt() @Min(1)
  deliveryDays: number;
}
