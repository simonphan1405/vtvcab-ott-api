import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContentStatus, Prisma } from '@prisma/client';
import type { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';

const entryFields = {
  addedAt: true,
  vod: {
    select: {
      id: true,
      categoryId: true,
      title: true,
      slug: true,
      thumbnailUrl: true,
      durationSeconds: true,
      publishedAt: true,
    },
  },
} satisfies Prisma.WatchlistSelect;

@Injectable()
export class WatchlistService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, { page, limit }: PaginationQueryDto) {
    // VOD bị gỡ xuất bản vẫn còn trong bảng nhưng bị ẩn khỏi danh sách.
    const where: Prisma.WatchlistWhereInput = {
      userId,
      vod: { status: ContentStatus.PUBLISHED },
    };
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.watchlist.findMany({
          where,
          select: entryFields,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ addedAt: 'desc' }, { vodId: 'desc' }],
        }),
        this.prisma.watchlist.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async add(userId: string, vodId: string) {
    const vod = await this.prisma.vodContent.findUnique({
      where: { id: vodId, status: ContentStatus.PUBLISHED },
      select: { id: true },
    });
    if (!vod) throw new NotFoundException('VOD not found');

    try {
      return await this.prisma.watchlist.create({
        data: { userId, vodId },
        select: entryFields,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002')
          throw new ConflictException('VOD is already in the watchlist');
        // VOD bị xóa giữa lúc kiểm tra và lúc ghi.
        if (error.code === 'P2003')
          throw new NotFoundException('VOD not found');
      }
      throw error;
    }
  }

  async remove(userId: string, vodId: string): Promise<void> {
    // Không lọc theo trạng thái để người dùng vẫn gỡ được VOD đã bị ẩn.
    const { count } = await this.prisma.watchlist.deleteMany({
      where: { userId, vodId },
    });
    if (count === 0) {
      throw new NotFoundException('VOD is not in the watchlist');
    }
  }
}
