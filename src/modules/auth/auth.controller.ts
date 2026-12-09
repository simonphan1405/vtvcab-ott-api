import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { HttpErrorResponseDto } from '../../common/dto/http-error-response.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import {
  AuthTokensResponseDto,
  AuthUserResponseDto,
} from './auth-response.dto.js';
import { LoginDto, RefreshTokenDto, RegisterDto } from './auth.dto.js';
import { AuthRateLimit } from '../../infrastructure/security/rate-limit.js';
import { AuthService } from './auth.service.js';

@ApiTags('Auth')
@ApiInternalServerErrorResponse({ type: HttpErrorResponseDto })
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @AuthRateLimit()
  @Post('register')
  @ApiOperation({ summary: 'Đăng ký tài khoản' })
  @ApiCreatedResponse({ type: AuthUserResponseDto })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description: 'Dữ liệu đăng ký không hợp lệ.',
  })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Email đã được đăng ký.',
  })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @AuthRateLimit()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Đăng nhập',
    description: 'Cấp cặp token mới và thay thế refresh token trước đó.',
  })
  @ApiOkResponse({ type: AuthTokensResponseDto })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description: 'Dữ liệu đăng nhập không hợp lệ.',
  })
  @ApiUnauthorizedResponse({
    type: HttpErrorResponseDto,
    description:
      'Thông tin đăng nhập không hợp lệ hoặc tài khoản đã bị vô hiệu hóa.',
  })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  // Làm mới và đăng xuất dùng refresh token trong body, kể cả khi access token đã hết hạn.
  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Làm mới phiên đăng nhập',
    description:
      'Gửi refresh token hiện tại trong body. Dùng refresh token mới từ phản hồi cho lần tiếp theo.',
  })
  @ApiOkResponse({ type: AuthTokensResponseDto })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description: 'Dữ liệu gửi lên không hợp lệ.',
  })
  @ApiUnauthorizedResponse({
    type: HttpErrorResponseDto,
    description: 'Refresh token hết hạn, đã bị thay thế hoặc không hợp lệ.',
  })
  refresh(@Body() { refreshToken }: RefreshTokenDto) {
    return this.auth.refresh(refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Đăng xuất',
    description:
      'Thu hồi refresh token gửi trong body. Access token đã cấp tiếp tục dùng được đến khi hết hạn nếu tài khoản vẫn hoạt động.',
  })
  @ApiNoContentResponse({ description: 'Đã thu hồi refresh token.' })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description: 'Dữ liệu gửi lên không hợp lệ.',
  })
  @ApiUnauthorizedResponse({
    type: HttpErrorResponseDto,
    description: 'Refresh token hết hạn, đã bị thu hồi hoặc không hợp lệ.',
  })
  logout(@Body() { refreshToken }: RefreshTokenDto) {
    return this.auth.logout(refreshToken);
  }

  // Guard xác thực access token và cung cấp người dùng cho @CurrentUser.
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Lấy thông tin tài khoản hiện tại' })
  @ApiOkResponse({ type: AuthUserResponseDto })
  @ApiUnauthorizedResponse({
    type: HttpErrorResponseDto,
    description: 'Thiếu access token hợp lệ hoặc tài khoản đã bị vô hiệu hóa.',
  })
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
