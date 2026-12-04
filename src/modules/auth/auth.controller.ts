import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { LoginDto, RefreshTokenDto, RegisterDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  // Làm mới và đăng xuất dùng refresh token trong body, kể cả khi access token đã hết hạn.
  @Public()
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() { refreshToken }: RefreshTokenDto) {
    return this.auth.refresh(refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Body() { refreshToken }: RefreshTokenDto) {
    return this.auth.logout(refreshToken);
  }

  // Guard xác thực access token và cung cấp người dùng cho @CurrentUser.
  @Get('me')
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
