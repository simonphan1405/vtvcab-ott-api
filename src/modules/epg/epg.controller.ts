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
import {
  EpgItemResponseDto,
  EpgListResponseDto,
} from './dto/epg-response.dto.js';
import {
  CreateEpgScheduleDto,
  QueryEpgScheduleDto,
  UpdateEpgScheduleDto,
} from './dto/epg-schedule.dto.js';
import { EpgService } from './epg.service.js';

@ApiTags('Lịch phát sóng EPG')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: HttpErrorResponseDto })
@ApiBadRequestResponse({ type: HttpErrorResponseDto })
@ApiInternalServerErrorResponse({ type: HttpErrorResponseDto })
@Controller('epg-schedules')
export class EpgController {
  constructor(private readonly epg: EpgService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Tạo lịch phát sóng',
    description: 'Yêu cầu quyền ADMIN.',
  })
  @ApiCreatedResponse({ type: EpgItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({
    type: HttpErrorResponseDto,
    description: 'Kênh đích không tồn tại.',
  })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Lịch chồng giờ trên cùng kênh.',
  })
  async create(
    @Body() dto: CreateEpgScheduleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { data: await this.epg.create(dto, user.id) };
  }

  @Get()
  @ApiOperation({
    summary: 'Liệt kê lịch phát sóng',
    description:
      'Lấy các chương trình có thời lượng giao với khoảng from–to. Người dùng thường chỉ thấy lịch của kênh đang phát.',
  })
  @ApiOkResponse({ type: EpgListResponseDto })
  list(@Query() query: QueryEpgScheduleDto, @CurrentUser() user: AuthUser) {
    return this.epg.list(query, user.role);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy chi tiết lịch phát sóng' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: EpgItemResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return { data: await this.epg.findOne(id, user.role) };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cập nhật lịch phát sóng',
    description: 'Yêu cầu quyền ADMIN. Chỉ gửi các trường cần cập nhật.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: EpgItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({
    type: HttpErrorResponseDto,
    description: 'Lịch hoặc kênh đích không tồn tại.',
  })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Lịch chồng giờ trên cùng kênh.',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEpgScheduleDto,
  ) {
    return { data: await this.epg.update(id, dto) };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Xóa vĩnh viễn lịch phát sóng',
    description: 'Yêu cầu quyền ADMIN.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.epg.remove(id);
  }
}
