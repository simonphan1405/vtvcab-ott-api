import { ApiProperty } from '@nestjs/swagger';
import { ContentStatus } from '@prisma/client';

class VodResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: 'integer', example: 1 })
  categoryId: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  authorId: string | null;

  @ApiProperty({ example: 'Bản tin thể thao' })
  title: string;

  @ApiProperty({ example: 'ban-tin-the-thao' })
  slug: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ format: 'uri', example: 'https://example.com/video.mp4' })
  videoUrl: string;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  thumbnailUrl: string | null;

  @ApiProperty({ type: 'integer', minimum: 0, example: 120 })
  durationSeconds: number;

  @ApiProperty({
    pattern: '^-?[0-9]+$',
    example: '42',
    description: 'Số lượt xem được trả về dưới dạng chuỗi.',
  })
  viewCount: string;

  @ApiProperty({ enum: ContentStatus, enumName: 'ContentStatus' })
  status: ContentStatus;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  publishedAt: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt: string;
}

class VodPaginationDto {
  @ApiProperty({ type: 'integer', example: 1 })
  page: number;

  @ApiProperty({ type: 'integer', example: 20 })
  limit: number;

  @ApiProperty({ type: 'integer', example: 42 })
  total: number;

  @ApiProperty({ type: 'integer', example: 3 })
  totalPages: number;
}

export class VodItemResponseDto {
  @ApiProperty({ type: VodResponseDto })
  data: VodResponseDto;
}

export class VodListResponseDto {
  @ApiProperty({ type: [VodResponseDto] })
  data: VodResponseDto[];

  @ApiProperty({ type: VodPaginationDto })
  meta: VodPaginationDto;
}
