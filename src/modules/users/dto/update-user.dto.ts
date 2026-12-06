import { PartialType, PickType } from '@nestjs/swagger';
import { RegisterDto } from '../../auth/auth.dto.js';
import { CreateUserDto } from './create-user.dto.js';

// ADMIN có thể đặt lại mật khẩu. Khi đó refresh token hiện tại bị thu hồi.
export class UpdateUserDto extends PartialType(CreateUserDto, {
  skipNullProperties: false,
}) {}

// Người dùng tự sửa hồ sơ của mình. Email và quyền chỉ ADMIN được đổi.
export class UpdateProfileDto extends PartialType(
  PickType(RegisterDto, ['fullName'] as const),
  { skipNullProperties: false },
) {}
