import { ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsBoolean, IsEnum, ValidateIf } from 'class-validator';
import { RegisterDto } from '../../auth/auth.dto.js';

// ADMIN tạo tài khoản với cùng quy tắc email, mật khẩu, họ tên như khi đăng ký.
export class CreateUserDto extends RegisterDto {
  @ApiPropertyOptional({
    enum: UserRole,
    enumName: 'UserRole',
    default: UserRole.USER,
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ default: true })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}
