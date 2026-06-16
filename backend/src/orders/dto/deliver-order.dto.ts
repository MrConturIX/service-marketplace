import { IsOptional, IsString, MaxLength } from 'class-validator';

export class DeliverOrderDto {
  @IsOptional() @IsString() @MaxLength(2000)
  deliveryNote?: string;
}
