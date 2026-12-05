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
import { ChannelService } from './channel.service.js';
import {
  ChannelItemResponseDto,
  ChannelListResponseDto,
} from './dto/channel-response.dto.js';
import { CreateChannelDto } from './dto/create-channel.dto.js';
import { QueryChannelDto } from './dto/query-channel.dto.js';
import { UpdateChannelDto } from './dto/update-channel.dto.js';

@ApiTags('Kênh truyền hình')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: HttpErrorResponseDto })
@ApiInternalServerErrorResponse({ type: HttpErrorResponseDto })
@ApiBadRequestResponse({ type: HttpErrorResponseDto })
@Controller('channels')
export class ChannelController {
  constructor(private readonly channels: ChannelService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Tạo kênh', description: 'Yêu cầu quyền ADMIN.' })
  @ApiCreatedResponse({ type: ChannelItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Mã kênh đã được sử dụng.',
  })
  async create(@Body() dto: CreateChannelDto) {
    return { data: await this.channels.create(dto) };
  }

  @Get()
  @ApiOperation({
    summary: 'Liệt kê kênh',
    description:
      'Người dùng thường chỉ thấy kênh đang phát. ADMIN có thể xem và lọc theo trạng thái.',
  })
  @ApiOkResponse({ type: ChannelListResponseDto })
  @ApiForbiddenResponse({
    type: HttpErrorResponseDto,
    description: 'Chỉ ADMIN được lọc theo trạng thái.',
  })
  list(@Query() query: QueryChannelDto, @CurrentUser() user: AuthUser) {
    return this.channels.list(query, user.role);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Lấy chi tiết kênh',
    description: 'Người dùng thường chỉ xem được kênh đang phát.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ChannelItemResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return { data: await this.channels.findOne(id, user.role) };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cập nhật kênh',
    description: 'Yêu cầu quyền ADMIN. Chỉ gửi các trường cần cập nhật.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: ChannelItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Mã kênh đã được sử dụng.',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateChannelDto,
  ) {
    return { data: await this.channels.update(id, dto) };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Xóa kênh',
    description:
      'Yêu cầu quyền ADMIN. Xóa vĩnh viễn kênh và toàn bộ lịch EPG của kênh.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Đã xóa kênh và lịch EPG liên quan.' })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.channels.remove(id);
  }
}
