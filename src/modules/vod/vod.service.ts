import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContentStatus, Prisma, UserRole } from '@prisma/client';
import type { VodContent } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type { CreateVodDto } from './dto/create-vod.dto.js';
import type { QueryVodDto } from './dto/query-vod.dto.js';
import type { UpdateVodDto } from './dto/update-vod.dto.js';

@Injectable()
export class VodService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateVodDto, authorId: string) {
    const { publishedAt, ...fields } = dto;
    try {
      const vod = await this.prisma.vodContent.create({
        data: { ...fields, authorId, publishedAt: asDate(publishedAt) },
      });
      return toResponse(vod);
    } catch (error) {
      throwWriteError(error);
    }
  }

  async list(
    { page, limit, categoryId, status, search }: QueryVodDto,
    role: UserRole,
  ) {
    if (role !== UserRole.ADMIN && status !== undefined) {
      throw new ForbiddenException('Only administrators can filter by status');
    }

    const where: Prisma.VodContentWhereInput = {
      categoryId,
      status: role === UserRole.ADMIN ? status : ContentStatus.PUBLISHED,
      // Thoát ký tự đại diện của LIKE để tìm chuỗi người dùng đã nhập.
      title:
        search === undefined
          ? undefined
          : {
              contains: search.trim().replace(/[\\%_]/g, '\\$&'),
              mode: 'insensitive',
            },
    };
    const [items, total] = await this.prisma.$transaction(
      [
        this.prisma.vodContent.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
        this.prisma.vodContent.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      data: items.map(toResponse),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, role: UserRole) {
    const vod = await this.prisma.vodContent.findUnique({
      where: {
        id,
        status: role === UserRole.ADMIN ? undefined : ContentStatus.PUBLISHED,
      },
    });
    if (!vod) throw new NotFoundException('VOD not found');
    return toResponse(vod);
  }

  async update(id: string, dto: UpdateVodDto) {
    const { publishedAt, ...fields } = dto;
    try {
      const vod = await this.prisma.vodContent.update({
        where: { id },
        data: { ...fields, publishedAt: asDate(publishedAt) },
      });
      return toResponse(vod);
    } catch (error) {
      throwWriteError(error);
    }
  }

  async archive(id: string): Promise<void> {
    // Chỉ cập nhật trạng thái để giữ nguyên bản ghi và liên kết danh sách xem.
    const { count } = await this.prisma.vodContent.updateMany({
      where: { id, status: { not: ContentStatus.ARCHIVED } },
      data: { status: ContentStatus.ARCHIVED },
    });
    if (
      count === 0 &&
      !(await this.prisma.vodContent.findUnique({
        where: { id },
        select: { id: true },
      }))
    ) {
      throw new NotFoundException('VOD not found');
    }
  }
}

function asDate(value: string | null | undefined) {
  return typeof value === 'string' ? new Date(value) : value;
}

function toResponse({ viewCount, ...vod }: VodContent) {
  return { ...vod, viewCount: viewCount.toString() };
}

function throwWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002':
        throw new ConflictException('VOD slug already exists');
      case 'P2003':
        throw new BadRequestException('VOD category or author does not exist');
      case 'P2025':
        throw new NotFoundException('VOD not found');
    }
  }
  throw error;
}
