import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { queryInteger } from '../../../common/dto/pagination-query.dto.js';

// Giới hạn trong khoảng INTEGER của PostgreSQL để Prisma không báo lỗi 500.
export class CategoryIdParamDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2_147_483_647 })
  @Transform(queryInteger)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  id: number;
}
