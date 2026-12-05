import { ApiProperty } from '@nestjs/swagger';

export class EpgScheduleResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  channelId: string;

  @ApiProperty({ example: 'Bản tin tối' })
  programTitle: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  startTime: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  endTime: Date;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  createdById: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

class EpgPaginationDto {
  @ApiProperty({ type: 'integer', example: 1 })
  page: number;

  @ApiProperty({ type: 'integer', example: 20 })
  limit: number;

  @ApiProperty({ type: 'integer', example: 42 })
  total: number;

  @ApiProperty({ type: 'integer', example: 3 })
  totalPages: number;
}

export class EpgItemResponseDto {
  @ApiProperty({ type: EpgScheduleResponseDto })
  data: EpgScheduleResponseDto;
}

export class EpgListResponseDto {
  @ApiProperty({ type: [EpgScheduleResponseDto] })
  data: EpgScheduleResponseDto[];

  @ApiProperty({ type: EpgPaginationDto })
  meta: EpgPaginationDto;
}
