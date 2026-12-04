import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContentStatus } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class VodDetailsDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uri',
    nullable: true,
    description: 'URL HTTP hoặc HTTPS.',
  })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  thumbnailUrl?: string | null;

  @ApiPropertyOptional({ type: 'integer', minimum: 0, maximum: 2_147_483_647 })
  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  durationSeconds?: number;

  @ApiPropertyOptional({ enum: ContentStatus, enumName: 'ContentStatus' })
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Thời điểm ISO 8601 kèm múi giờ.',
  })
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/,
  )
  publishedAt?: string | null;
}

export class CreateVodDto extends VodDetailsDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: 2_147_483_647,
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId: number;

  @ApiProperty({ pattern: '\\S', maxLength: 255, example: 'Bản tin thể thao' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  title: string;

  @ApiProperty({
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
    maxLength: 280,
    example: 'ban-tin-the-thao',
  })
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(280)
  slug: string;

  @ApiProperty({
    format: 'uri',
    description: 'URL HTTP hoặc HTTPS.',
    example: 'https://example.com/video.mp4',
  })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  videoUrl: string;
}
