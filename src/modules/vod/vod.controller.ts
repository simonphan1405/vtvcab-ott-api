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
import { CreateVodDto } from './dto/create-vod.dto.js';
import { QueryVodDto } from './dto/query-vod.dto.js';
import { UpdateVodDto } from './dto/update-vod.dto.js';
import {
  VodItemResponseDto,
  VodListResponseDto,
} from './dto/vod-response.dto.js';
import { VodService } from './vod.service.js';

@ApiTags('VOD')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  type: HttpErrorResponseDto,
  description: 'Thiếu access token hợp lệ hoặc tài khoản đã bị vô hiệu hóa.',
})
@ApiInternalServerErrorResponse({ type: HttpErrorResponseDto })
@Controller('vod')
export class VodController {
  constructor(private readonly vod: VodService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Tạo VOD', description: 'Yêu cầu quyền ADMIN.' })
  @ApiCreatedResponse({ type: VodItemResponseDto })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description:
      'Dữ liệu không hợp lệ hoặc danh mục hay tác giả không tồn tại.',
  })
  @ApiForbiddenResponse({
    type: HttpErrorResponseDto,
    description: 'Yêu cầu quyền ADMIN.',
  })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Slug đã được sử dụng.',
  })
  async create(@Body() dto: CreateVodDto, @CurrentUser() user: AuthUser) {
    return { data: await this.vod.create(dto, user.id) };
  }

  @Get()
  @ApiOperation({
    summary: 'Liệt kê VOD',
    description:
      'Người dùng thường chỉ thấy VOD đã xuất bản. ADMIN có thể xem mọi trạng thái và lọc theo trạng thái.',
  })
  @ApiOkResponse({ type: VodListResponseDto })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description: 'Tham số lọc hoặc phân trang không hợp lệ.',
  })
  @ApiForbiddenResponse({
    type: HttpErrorResponseDto,
    description: 'Chỉ ADMIN được lọc theo trạng thái.',
  })
  list(@Query() query: QueryVodDto, @CurrentUser() user: AuthUser) {
    return this.vod.list(query, user.role);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Lấy chi tiết VOD',
    description:
      'Người dùng thường chỉ xem được VOD đã xuất bản. ADMIN có thể xem VOD ở mọi trạng thái.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: VodItemResponseDto })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description: 'ID phải là UUID hợp lệ.',
  })
  @ApiNotFoundResponse({
    type: HttpErrorResponseDto,
    description:
      'VOD không tồn tại hoặc chưa được xuất bản đối với người dùng thường.',
  })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return { data: await this.vod.findOne(id, user.role) };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cập nhật VOD',
    description: 'Yêu cầu quyền ADMIN. Chỉ gửi các trường cần cập nhật.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: VodItemResponseDto })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description: 'ID hoặc dữ liệu không hợp lệ, hoặc danh mục không tồn tại.',
  })
  @ApiForbiddenResponse({
    type: HttpErrorResponseDto,
    description: 'Yêu cầu quyền ADMIN.',
  })
  @ApiNotFoundResponse({
    type: HttpErrorResponseDto,
    description: 'VOD không tồn tại.',
  })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Slug đã được sử dụng.',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVodDto,
  ) {
    return { data: await this.vod.update(id, dto) };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Lưu trữ VOD',
    description:
      'Yêu cầu quyền ADMIN. Đặt trạng thái thành ARCHIVED và giữ lại bản ghi.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse({ description: 'VOD đã ở trạng thái ARCHIVED.' })
  @ApiBadRequestResponse({
    type: HttpErrorResponseDto,
    description: 'ID phải là UUID hợp lệ.',
  })
  @ApiForbiddenResponse({
    type: HttpErrorResponseDto,
    description: 'Yêu cầu quyền ADMIN.',
  })
  @ApiNotFoundResponse({
    type: HttpErrorResponseDto,
    description: 'VOD không tồn tại.',
  })
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.vod.archive(id);
  }
}
