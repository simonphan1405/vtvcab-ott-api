import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddWatchlistDto {
  @ApiProperty({ format: 'uuid', description: 'VOD đã xuất bản cần lưu.' })
  @IsUUID()
  vodId: string;
}
