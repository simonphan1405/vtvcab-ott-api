import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';

export class QueryChannelDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    example: 'vtv',
    maxLength: 150,
    description: 'Tìm theo một phần tên hoặc mã kênh.',
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Chỉ ADMIN được lọc theo trạng thái đang phát.',
  })
  @Transform(({ value }): unknown => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value as unknown;
  })
  @IsOptional()
  @IsBoolean()
  isLive?: boolean;
}
