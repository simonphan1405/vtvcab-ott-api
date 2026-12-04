import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { VodDetailsDto } from './create-vod.dto.js';

export class UpdateVodDto extends VodDetailsDto {
  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 2_147_483_647 })
  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId?: number;

  @ApiPropertyOptional({ pattern: '\\S', maxLength: 255 })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
    maxLength: 280,
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(280)
  slug?: string;

  @ApiPropertyOptional({ format: 'uri', description: 'URL HTTP hoặc HTTPS.' })
  @ValidateIf((_, value) => value !== undefined)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  videoUrl?: string;
}
