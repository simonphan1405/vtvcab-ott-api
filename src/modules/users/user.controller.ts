import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { HttpErrorResponseDto } from '../../common/dto/http-error-response.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { QueryUserDto } from './dto/query-user.dto.js';
import { UpdateProfileDto, UpdateUserDto } from './dto/update-user.dto.js';
import {
  UserItemResponseDto,
  UserListResponseDto,
} from './dto/user-response.dto.js';
import { UserService } from './user.service.js';

@ApiTags('Người dùng')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: HttpErrorResponseDto })
@ApiInternalServerErrorResponse({ type: HttpErrorResponseDto })
@ApiBadRequestResponse({ type: HttpErrorResponseDto })
@Controller('users')
export class UserController {
  constructor(private readonly users: UserService) {}

  // Các route /users/me phải khai báo trước /users/:id để không bị ParseUUIDPipe chặn.
  @Get('me')
  @ApiOperation({ summary: 'Xem hồ sơ của tôi' })
  @ApiOkResponse({ type: UserItemResponseDto })
  async me(@CurrentUser() user: AuthUser) {
    return { data: await this.users.findOne(user.id) };
  }

  @Patch('me')
  @ApiOperation({
    summary: 'Cập nhật hồ sơ của tôi',
    description: 'Chỉ đổi được họ tên. Email và quyền do ADMIN quản lý.',
  })
  @ApiOkResponse({ type: UserItemResponseDto })
  async updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return { data: await this.users.updateProfile(user.id, dto) };
  }

  @Put('me/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Đổi mật khẩu của tôi',
    description:
      'Thu hồi refresh token hiện tại. Access token đã cấp vẫn dùng được đến khi hết hạn.',
  })
  @ApiNoContentResponse({ description: 'Đã đổi mật khẩu.' })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Mật khẩu vừa được đổi bởi một yêu cầu khác.',
  })
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.users.changePassword(user.id, dto);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Tạo người dùng',
    description:
      'Yêu cầu quyền ADMIN. Mặc định tạo tài khoản USER đang hoạt động.',
  })
  @ApiCreatedResponse({ type: UserItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Email đã được đăng ký.',
  })
  async create(@Body() dto: CreateUserDto) {
    return { data: await this.users.create(dto) };
  }

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Liệt kê người dùng',
    description: 'Yêu cầu quyền ADMIN.',
  })
  @ApiOkResponse({ type: UserListResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  list(@Query() query: QueryUserDto) {
    return this.users.list(query);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Lấy chi tiết người dùng',
    description: 'Yêu cầu quyền ADMIN.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: UserItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return { data: await this.users.findOne(id) };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cập nhật người dùng',
    description:
      'Yêu cầu quyền ADMIN. Đổi mật khẩu, quyền hoặc khóa tài khoản sẽ thu hồi refresh token. ADMIN không thể tự hạ quyền hoặc tự khóa mình.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: UserItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Email đã được đăng ký.',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return { data: await this.users.update(id, dto, actor.id) };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Xóa người dùng',
    description:
      'Yêu cầu quyền ADMIN. Xóa vĩnh viễn tài khoản và danh sách xem. VOD và lịch EPG do người này tạo được giữ lại. ADMIN không thể tự xóa mình.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Đã xóa người dùng.' })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.users.remove(id, actor.id);
  }
}
