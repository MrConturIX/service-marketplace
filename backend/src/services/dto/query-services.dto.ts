import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

// Параметры поиска/фильтрации каталога
export class QueryServicesDto {
  @IsOptional() @IsString()
  q?: string; // полнотекстовый поиск по title/description

  @IsOptional() @IsUUID()
  categoryId?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  minPrice?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  maxPrice?: number;

  @IsOptional() @Type(() => Number) @Min(0) @Max(5)
  minRating?: number;

  @IsOptional() @IsIn(['priceCents', 'ratingAvg', 'createdAt', 'ordersCount'])
  sortBy?: string = 'createdAt';

  @IsOptional() @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc' = 'desc';

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  limit?: number = 12;
}
