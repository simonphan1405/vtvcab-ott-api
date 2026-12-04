import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ContentStatus } from '@prisma/client';
import {
  PaginationQueryDto,
  queryInteger,
} from '../../../common/dto/pagination-query.dto.js';

export class QueryVodDto extends PaginationQueryDto {
  @Transform(queryInteger)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId?: number;

  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  search?: string;
}
