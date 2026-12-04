import { ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 2_147_483_647 })
  @Transform(queryInteger)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId?: number;

  @ApiPropertyOptional({
    enum: ContentStatus,
    enumName: 'ContentStatus',
    description: 'Chỉ ADMIN được lọc theo trạng thái.',
  })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @ApiPropertyOptional({
    pattern: '\\S',
    maxLength: 255,
    description: 'Tìm theo tiêu đề, không phân biệt hoa thường.',
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  search?: string;
}
