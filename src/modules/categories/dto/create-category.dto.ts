import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

export class CreateCategoryDto {
  @ApiProperty({ pattern: '\\S', maxLength: 100, example: 'Thể thao' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  name: string;

  @ApiProperty({
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
    maxLength: 120,
    example: 'the-thao',
  })
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(120)
  slug: string;
}
