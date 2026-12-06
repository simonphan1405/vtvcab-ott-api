import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';

export class QueryCategoryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    pattern: '\\S',
    maxLength: 120,
    description: 'Tìm theo một phần tên hoặc slug, không phân biệt hoa thường.',
  })
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  search?: string;
}
