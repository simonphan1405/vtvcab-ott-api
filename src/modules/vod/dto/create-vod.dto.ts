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
  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  thumbnailUrl?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  durationSeconds?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/,
  )
  publishedAt?: string | null;
}

export class CreateVodDto extends VodDetailsDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId: number;

  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  title: string;

  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(280)
  slug: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  videoUrl: string;
}
