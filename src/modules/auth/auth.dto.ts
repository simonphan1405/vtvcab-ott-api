import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsByteLength,
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

// Chuẩn hóa email thống nhất trước khi kiểm tra định dạng, đăng ký hoặc đăng nhập.
class EmailDto {
  @ApiProperty({
    format: 'email',
    maxLength: 255,
    example: 'admin@example.com',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email: string;
}

// bcrypt chỉ xử lý tối đa 72 byte. Đăng ký còn yêu cầu tối thiểu 8 ký tự.
export class LoginDto extends EmailDto {
  @ApiProperty({
    format: 'password',
    description: 'Mật khẩu dài từ 1 đến 72 byte UTF-8.',
    example: 'Admin@123',
  })
  @IsString()
  @IsByteLength(1, 72)
  password: string;
}

export class RegisterDto extends EmailDto {
  @ApiProperty({
    format: 'password',
    minLength: 8,
    description: 'Mật khẩu có ít nhất 8 ký tự và dài tối đa 72 byte UTF-8.',
  })
  @IsString()
  @IsByteLength(8, 72)
  @MinLength(8)
  password: string;

  @ApiProperty({ minLength: 1, maxLength: 100, example: 'Nguyễn Văn An' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    minLength: 1,
    maxLength: 4096,
    description: 'Refresh token mới nhất do API đăng nhập hoặc làm mới cấp.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  refreshToken: string;
}
