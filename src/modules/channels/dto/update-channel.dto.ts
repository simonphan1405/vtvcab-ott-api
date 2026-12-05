import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';
import { CreateChannelDto } from './create-channel.dto.js';

export class UpdateChannelDto extends PartialType(
  OmitType(CreateChannelDto, ['isLive'] as const),
  { skipNullProperties: false },
) {
  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isLive?: boolean;
}
