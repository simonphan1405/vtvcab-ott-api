import { ApiProperty } from '@nestjs/swagger';

class WatchlistVodDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: 'integer', example: 1 })
  categoryId: number;

  @ApiProperty({ example: 'Bản tin thể thao' })
  title: string;

  @ApiProperty({ example: 'ban-tin-the-thao' })
  slug: string;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  thumbnailUrl: string | null;

  @ApiProperty({ type: 'integer', minimum: 0, example: 120 })
  durationSeconds: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  publishedAt: Date | null;
}

export class WatchlistEntryDto {
  @ApiProperty({ type: String, format: 'date-time' })
  addedAt: Date;

  @ApiProperty({ type: WatchlistVodDto })
  vod: WatchlistVodDto;
}

class WatchlistPaginationDto {
  @ApiProperty({ type: 'integer', example: 1 })
  page: number;

  @ApiProperty({ type: 'integer', example: 20 })
  limit: number;

  @ApiProperty({ type: 'integer', example: 42 })
  total: number;

  @ApiProperty({ type: 'integer', example: 3 })
  totalPages: number;
}

export class WatchlistItemResponseDto {
  @ApiProperty({ type: WatchlistEntryDto })
  data: WatchlistEntryDto;
}

export class WatchlistListResponseDto {
  @ApiProperty({ type: [WatchlistEntryDto] })
  data: WatchlistEntryDto[];

  @ApiProperty({ type: WatchlistPaginationDto })
  meta: WatchlistPaginationDto;
}
