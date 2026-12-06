import { ApiProperty } from '@nestjs/swagger';
import { IsByteLength, IsString, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @ApiProperty({ format: 'password', description: 'Mật khẩu hiện tại.' })
  @IsString()
  @IsByteLength(1, 72)
  currentPassword: string;

  @ApiProperty({
    format: 'password',
    minLength: 8,
    description: 'Mật khẩu mới có ít nhất 8 ký tự và dài tối đa 72 byte UTF-8.',
  })
  @IsString()
  @IsByteLength(8, 72)
  @MinLength(8)
  newPassword: string;
}
