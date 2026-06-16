import { IsArray, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(120)
  fullName?: string;

  @IsOptional() @IsString() @MaxLength(160)
  headline?: string;

  @IsOptional() @IsString() @MaxLength(2000)
  bio?: string;

  @IsOptional() @IsUrl()
  avatarUrl?: string;

  @IsOptional() @IsArray() @IsString({ each: true })
  skills?: string[];
}
