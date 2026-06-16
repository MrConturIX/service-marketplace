import { IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
export class SendMessageDto {
  @IsUUID() chatId: string;
  @IsString() @MaxLength(4000) body: string;
  @IsOptional() @IsArray() @IsString({ each: true }) attachments?: string[];
}
