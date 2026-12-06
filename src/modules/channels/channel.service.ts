import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_LIMIT,
} from '../../common/dto/pagination-query.dto.js';
import { CatalogCacheService } from '../../infrastructure/cache/catalog-cache.service.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type { CreateChannelDto } from './dto/create-channel.dto.js';
import type { QueryChannelDto } from './dto/query-channel.dto.js';
import type { UpdateChannelDto } from './dto/update-channel.dto.js';

const channelFields = {
  id: true,
  code: true,
  name: true,
  streamUrl: true,
  logoUrl: true,
  isLive: true,
  createdAt: true,
} satisfies Prisma.ChannelSelect;

@Injectable()
export class ChannelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CatalogCacheService,
  ) {}

  async create(data: CreateChannelDto) {
    try {
      const channel = await this.prisma.channel.create({
        data,
        select: channelFields,
      });
      await this.cache.invalidate('channels');
      return channel;
    } catch (error) {
      throwChannelWriteError(error);
    }
  }

  async list(query: QueryChannelDto, role: UserRole) {
    const { page, limit, search, isLive } = query;
    if (role !== UserRole.ADMIN && isLive !== undefined) {
      throw new ForbiddenException(
        'Only administrators can filter by live status',
      );
    }

    if (
      role === UserRole.USER &&
      page === DEFAULT_PAGE &&
      limit === DEFAULT_PAGE_LIMIT &&
      search === undefined
    ) {
      return this.cache.getOrLoad('channels', () => this.loadList(query, role));
    }
    return this.loadList(query, role);
  }

  private async loadList(
    { page, limit, search, isLive }: QueryChannelDto,
    role: UserRole,
  ) {
    const where: Prisma.ChannelWhereInput = {
      isLive: role === UserRole.ADMIN ? isLive : true,
    };
    if (search !== undefined) {
      // Tìm chuỗi đã nhập và thoát các ký tự đại diện của LIKE.
      const match = {
        contains: search.trim().replace(/[\\%_]/g, '\\$&'),
        mode: Prisma.QueryMode.insensitive,
      };
      where.OR = [{ name: match }, { code: match }];
    }

    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.channel.findMany({
          where,
          select: channelFields,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
        this.prisma.channel.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, role: UserRole) {
    const channel = await this.prisma.channel.findUnique({
      where: { id, isLive: role === UserRole.ADMIN ? undefined : true },
      select: channelFields,
    });
    if (!channel) throw new NotFoundException('Channel not found');
    return channel;
  }

  async update(id: string, data: UpdateChannelDto) {
    try {
      const channel = await this.prisma.channel.update({
        where: { id },
        data,
        select: channelFields,
      });
      await this.cache.invalidate('channels');
      return channel;
    } catch (error) {
      throwChannelWriteError(error);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      // Khóa ngoại ON DELETE CASCADE xóa lịch EPG trong cùng thao tác.
      await this.prisma.channel.delete({ where: { id }, select: { id: true } });
    } catch (error) {
      throwChannelWriteError(error);
    }
    await this.cache.invalidate('channels');
  }
}

function throwChannelWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002')
      throw new ConflictException('Channel code already exists');
    if (error.code === 'P2025')
      throw new NotFoundException('Channel not found');
  }
  throw error;
}
