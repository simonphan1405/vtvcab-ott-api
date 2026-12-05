import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CreateChannelDto {
  @ApiProperty({ example: 'VTV3', maxLength: 50 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(50)
  code: string;

  @ApiProperty({ example: 'Kênh giải trí', maxLength: 150 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  name: string;

  @ApiProperty({
    format: 'uri',
    example: 'https://example.com/live/index.m3u8',
  })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  streamUrl: string;

  @ApiPropertyOptional({ type: String, format: 'uri', nullable: true })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  logoUrl?: string | null;

  @ApiPropertyOptional({ default: true })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isLive?: boolean;
}
