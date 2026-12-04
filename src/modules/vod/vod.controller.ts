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
import { UserRole } from '@prisma/client';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CreateVodDto } from './dto/create-vod.dto.js';
import { QueryVodDto } from './dto/query-vod.dto.js';
import { UpdateVodDto } from './dto/update-vod.dto.js';
import { VodService } from './vod.service.js';

@Controller('vod')
export class VodController {
  constructor(private readonly vod: VodService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  async create(@Body() dto: CreateVodDto, @CurrentUser() user: AuthUser) {
    return { data: await this.vod.create(dto, user.id) };
  }

  @Get()
  list(@Query() query: QueryVodDto, @CurrentUser() user: AuthUser) {
    return this.vod.list(query, user.role);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return { data: await this.vod.findOne(id, user.role) };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVodDto,
  ) {
    return { data: await this.vod.update(id, dto) };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  archive(@Param('id', ParseUUIDPipe) id: string) {
    return this.vod.archive(id);
  }
}
