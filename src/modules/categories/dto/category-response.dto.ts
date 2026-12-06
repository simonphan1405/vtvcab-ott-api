import { ApiProperty } from '@nestjs/swagger';
import type { Category } from '@prisma/client';

export class CategoryResponseDto implements Category {
  @ApiProperty({ type: 'integer', example: 1 })
  id: number;

  @ApiProperty({ example: 'Thể thao' })
  name: string;

  @ApiProperty({ example: 'the-thao' })
  slug: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

class CategoryPaginationDto {
  @ApiProperty({ type: 'integer', example: 1 })
  page: number;

  @ApiProperty({ type: 'integer', example: 20 })
  limit: number;

  @ApiProperty({ type: 'integer', example: 42 })
  total: number;

  @ApiProperty({ type: 'integer', example: 3 })
  totalPages: number;
}

export class CategoryItemResponseDto {
  @ApiProperty({ type: CategoryResponseDto })
  data: CategoryResponseDto;
}

export class CategoryListResponseDto {
  @ApiProperty({ type: [CategoryResponseDto] })
  data: CategoryResponseDto[];

  @ApiProperty({ type: CategoryPaginationDto })
  meta: CategoryPaginationDto;
}
