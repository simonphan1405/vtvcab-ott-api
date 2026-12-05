import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';

const timestampPattern =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const timestampOptions = { strict: true, strictSeparator: true };

export class CreateEpgScheduleDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  channelId: string;

  @ApiProperty({ example: 'Bản tin tối', maxLength: 255 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  programTitle: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601(timestampOptions)
  @Matches(timestampPattern)
  startTime: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601(timestampOptions)
  @Matches(timestampPattern)
  endTime: string;
}

export class UpdateEpgScheduleDto extends PartialType(CreateEpgScheduleDto, {
  skipNullProperties: false,
}) {}

export class QueryEpgScheduleDto extends PaginationQueryDto {
  @ApiProperty({
    format: 'date-time',
    description: 'Mốc đầu của khoảng truy vấn, có múi giờ.',
  })
  @IsISO8601(timestampOptions)
  @Matches(timestampPattern)
  from: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Mốc cuối của khoảng truy vấn, có múi giờ.',
  })
  @IsISO8601(timestampOptions)
  @Matches(timestampPattern)
  to: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  channelId?: string;
}
