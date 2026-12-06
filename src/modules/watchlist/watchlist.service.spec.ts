import { ConflictException, NotFoundException } from '@nestjs/common';
import { ContentStatus, Prisma } from '@prisma/client';
import type { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { WatchlistService } from './watchlist.service.js';

const USER_ID = '00000000-0000-4000-8000-000000000001';
const VOD_ID = '00000000-0000-4000-8000-000000000002';

function setup() {
  const prisma = {
    vodContent: { findUnique: vi.fn().mockResolvedValue({ id: VOD_ID }) },
    watchlist: {
      create: vi.fn(),
      deleteMany: vi.fn(),
      findMany: vi.fn().mockReturnValue('findMany'),
      count: vi.fn().mockReturnValue('count'),
    },
    $transaction: vi.fn().mockResolvedValue([[], 0]),
  };
  const service = new WatchlistService(prisma as unknown as PrismaService);
  return { service, prisma };
}

describe('WatchlistService', () => {
  it('chỉ liệt kê VOD đang xuất bản của chính người dùng', async () => {
    const { service, prisma } = setup();
    const result = await service.list(USER_ID, { page: 2, limit: 10 });
    const where = { userId: USER_ID, vod: { status: ContentStatus.PUBLISHED } };
    expect(prisma.watchlist.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, skip: 10, take: 10 }),
    );
    expect(prisma.watchlist.count).toHaveBeenCalledWith({ where });
    expect(result.meta).toEqual({
      page: 2,
      limit: 10,
      total: 0,
      totalPages: 0,
    });
  });

  it('không thêm VOD chưa xuất bản hoặc không tồn tại', async () => {
    const { service, prisma } = setup();
    prisma.vodContent.findUnique.mockResolvedValue(null);
    await expect(service.add(USER_ID, VOD_ID)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.vodContent.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: VOD_ID, status: ContentStatus.PUBLISHED },
      }),
    );
    expect(prisma.watchlist.create).not.toHaveBeenCalled();
  });

  it('trả 409 khi VOD đã có trong danh sách', async () => {
    const { service, prisma } = setup();
    prisma.watchlist.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(service.add(USER_ID, VOD_ID)).rejects.toThrow(
      ConflictException,
    );
  });

  it('trả 404 khi gỡ VOD không có trong danh sách', async () => {
    const { service, prisma } = setup();
    prisma.watchlist.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.remove(USER_ID, VOD_ID)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.watchlist.deleteMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, vodId: VOD_ID },
    });
  });
});
