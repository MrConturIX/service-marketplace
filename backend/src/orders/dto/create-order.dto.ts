import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateOrderDto {
  @IsUUID()
  serviceId: string;

  @IsOptional() @IsString() @MaxLength(5000)
  requirements?: string;
}
