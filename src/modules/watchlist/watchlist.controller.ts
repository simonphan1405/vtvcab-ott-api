import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiInternalServerErrorResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { HttpErrorResponseDto } from '../../common/dto/http-error-response.dto.js';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { AddWatchlistDto } from './dto/add-watchlist.dto.js';
import {
  WatchlistItemResponseDto,
  WatchlistListResponseDto,
} from './dto/watchlist-response.dto.js';
import { WatchlistService } from './watchlist.service.js';

// Mỗi người dùng chỉ thao tác trên danh sách xem của chính mình.
@ApiTags('Danh sách xem')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: HttpErrorResponseDto })
@ApiInternalServerErrorResponse({ type: HttpErrorResponseDto })
@ApiBadRequestResponse({ type: HttpErrorResponseDto })
@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlist: WatchlistService) {}

  @Get()
  @ApiOperation({
    summary: 'Liệt kê danh sách xem của tôi',
    description: 'Mới thêm trước. Chỉ trả về VOD đang xuất bản.',
  })
  @ApiOkResponse({ type: WatchlistListResponseDto })
  list(@CurrentUser() user: AuthUser, @Query() query: PaginationQueryDto) {
    return this.watchlist.list(user.id, query);
  }

  @Post()
  @ApiOperation({
    summary: 'Thêm VOD vào danh sách xem',
    description: 'Chỉ thêm được VOD đang xuất bản.',
  })
  @ApiCreatedResponse({ type: WatchlistItemResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'VOD đã có trong danh sách xem.',
  })
  async add(@CurrentUser() user: AuthUser, @Body() { vodId }: AddWatchlistDto) {
    return { data: await this.watchlist.add(user.id, vodId) };
  }

  @Delete(':vodId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Gỡ VOD khỏi danh sách xem' })
  @ApiParam({ name: 'vodId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Đã gỡ VOD khỏi danh sách xem.' })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  remove(
    @CurrentUser() user: AuthUser,
    @Param('vodId', ParseUUIDPipe) vodId: string,
  ) {
    return this.watchlist.remove(user.id, vodId);
  }
}
