import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { AuthUser } from '../../common/auth/auth-user.js';

export class AuthUserResponseDto implements AuthUser {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'email', example: 'viewer@example.com' })
  email: string;

  @ApiProperty({ example: 'Nguyễn Văn An' })
  fullName: string;

  @ApiProperty({ enum: UserRole, enumName: 'UserRole', example: UserRole.USER })
  role: UserRole;
}

export class AuthTokensResponseDto {
  @ApiProperty({ description: 'JWT dùng trong header Authorization: Bearer.' })
  accessToken: string;

  @ApiProperty({ description: 'JWT dùng để làm mới phiên hoặc đăng xuất.' })
  refreshToken: string;
}
