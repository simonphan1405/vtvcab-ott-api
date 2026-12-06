import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { HttpErrorResponseDto } from '../../common/dto/http-error-response.dto.js';
import { CategoryService } from './category.service.js';
import { CategoryIdParamDto } from './dto/category-id-param.dto.js';
import {
  CategoryItemResponseDto,
  CategoryListResponseDto,
} from './dto/category-response.dto.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { QueryCategoryDto } from './dto/query-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@ApiTags('Danh mục')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: HttpErrorResponseDto })
@ApiInternalServerErrorResponse({ type: HttpErrorResponseDto })
@ApiBadRequestResponse({ type: HttpErrorResponseDto })
@Controller('categories')
export class CategoryController {
  constructor(private readonly categories: CategoryService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Tạo danh mục',
    description: 'Yêu cầu quyền ADMIN.',
  })
  @ApiCreatedResponse({ type: CategoryItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Slug đã được sử dụng.',
  })
  async create(@Body() dto: CreateCategoryDto) {
    return { data: await this.categories.create(dto) };
  }

  @Get()
  @ApiOperation({
    summary: 'Liệt kê danh mục',
    description: 'Sắp xếp theo tên.',
  })
  @ApiOkResponse({ type: CategoryListResponseDto })
  list(@Query() query: QueryCategoryDto) {
    return this.categories.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lấy chi tiết danh mục' })
  @ApiOkResponse({ type: CategoryItemResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  async findOne(@Param() { id }: CategoryIdParamDto) {
    return { data: await this.categories.findOne(id) };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Cập nhật danh mục',
    description: 'Yêu cầu quyền ADMIN. Chỉ gửi các trường cần cập nhật.',
  })
  @ApiOkResponse({ type: CategoryItemResponseDto })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Slug đã được sử dụng.',
  })
  async update(
    @Param() { id }: CategoryIdParamDto,
    @Body() dto: UpdateCategoryDto,
  ) {
    return { data: await this.categories.update(id, dto) };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Xóa danh mục',
    description:
      'Yêu cầu quyền ADMIN. Chỉ xóa được danh mục không còn VOD nào, kể cả VOD đã lưu trữ.',
  })
  @ApiNoContentResponse({ description: 'Đã xóa danh mục.' })
  @ApiForbiddenResponse({ type: HttpErrorResponseDto })
  @ApiNotFoundResponse({ type: HttpErrorResponseDto })
  @ApiConflictResponse({
    type: HttpErrorResponseDto,
    description: 'Danh mục vẫn còn VOD.',
  })
  remove(@Param() { id }: CategoryIdParamDto) {
    return this.categories.remove(id);
  }
}
