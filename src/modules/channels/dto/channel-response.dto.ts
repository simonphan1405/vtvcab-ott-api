import { ApiProperty } from '@nestjs/swagger';
import type { Channel } from '@prisma/client';

export class ChannelResponseDto implements Channel {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'VTV3' })
  code: string;

  @ApiProperty({ example: 'Kênh giải trí' })
  name: string;

  @ApiProperty({ format: 'uri' })
  streamUrl: string;

  @ApiProperty({ type: String, format: 'uri', nullable: true })
  logoUrl: string | null;

  @ApiProperty()
  isLive: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

class ChannelPaginationDto {
  @ApiProperty({ type: 'integer', example: 1 })
  page: number;

  @ApiProperty({ type: 'integer', example: 20 })
  limit: number;

  @ApiProperty({ type: 'integer', example: 42 })
  total: number;

  @ApiProperty({ type: 'integer', example: 3 })
  totalPages: number;
}

export class ChannelItemResponseDto {
  @ApiProperty({ type: ChannelResponseDto })
  data: ChannelResponseDto;
}

export class ChannelListResponseDto {
  @ApiProperty({ type: [ChannelResponseDto] })
  data: ChannelResponseDto[];

  @ApiProperty({ type: ChannelPaginationDto })
  meta: ChannelPaginationDto;
}
