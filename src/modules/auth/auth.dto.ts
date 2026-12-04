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
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email: string;
}

// bcrypt chỉ xử lý tối đa 72 byte. Đăng ký còn yêu cầu tối thiểu 8 ký tự.
export class LoginDto extends EmailDto {
  @IsString()
  @IsByteLength(1, 72)
  password: string;
}

export class RegisterDto extends EmailDto {
  @IsString()
  @IsByteLength(8, 72)
  @MinLength(8)
  password: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName: string;
}

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  refreshToken: string;
}
