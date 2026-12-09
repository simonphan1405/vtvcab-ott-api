import { beforeEach, expect, it, jest } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ContentStatus, UserRole } from '@prisma/client';
import { CatalogCacheService } from '../../src/infrastructure/cache/catalog-cache.service.js';
import { PrismaService } from '../../src/infrastructure/database/prisma.service.js';
import { QueryVodDto } from '../../src/modules/vod/dto/query-vod.dto.js';
import { VodService } from '../../src/modules/vod/vod.service.js';

const input = {
  categoryId: 1,
  slug: 'video',
  title: 'Video',
  videoUrl: 'https://example.com/video',
};
const row = { ...input, id: 'vod-1', viewCount: 9007199254740993n };
const page = {
  data: [{ ...row, viewCount: '9007199254740993' }],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};
const findMany = jest.fn(async (_query: unknown) => [row]);
const count = jest.fn(async () => 1);
const findUnique = jest.fn(async (_query: unknown) => null);
const create = jest.fn(async () => row);
const getOrLoad = jest.fn(
  async (_catalog: string, load: () => Promise<unknown>) => load(),
);
const invalidate = jest.fn(async (_catalog: string) => {});
let vod: VodService;

beforeEach(async () => {
  jest.clearAllMocks();
  const module = await Test.createTestingModule({
    providers: [
      VodService,
      {
        provide: PrismaService,
        useValue: {
          vodContent: { findMany, count, findUnique, create },
          $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
        },
      },
      { provide: CatalogCacheService, useValue: { getOrLoad, invalidate } },
    ],
  }).compile();
  vod = module.get(VodService);
});

it('trả trang từ cache mà không truy vấn dữ liệu hay đếm video', async () => {
  getOrLoad.mockResolvedValueOnce(page);
  await expect(vod.list(new QueryVodDto(), UserRole.USER)).resolves.toEqual(
    page,
  );
  expect(getOrLoad).toHaveBeenCalledWith('vod', expect.any(Function));
  expect(findMany).not.toHaveBeenCalled();
  expect(count).not.toHaveBeenCalled();
});

it('khi cache trống, tải video đã xuất bản và giữ chính xác số lượt xem', async () => {
  await expect(vod.list(new QueryVodDto(), UserRole.USER)).resolves.toEqual(
    page,
  );
  expect(getOrLoad).toHaveBeenCalledWith('vod', expect.any(Function));
  expect(findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({ status: ContentStatus.PUBLISHED }),
    }),
  );
});

it('vô hiệu hóa cache VOD khi tạo thành công và giữ cache khi ghi lỗi', async () => {
  create.mockRejectedValueOnce(new Error('write failed'));
  await expect(vod.create(input, 'author')).rejects.toThrow('write failed');
  expect(invalidate).not.toHaveBeenCalled();
  await expect(vod.create(input, 'author')).resolves.toEqual(page.data[0]);
  expect(invalidate).toHaveBeenCalledWith('vod');
});

it('báo không tìm thấy khi video không hiển thị với người xem', async () => {
  await expect(vod.findOne(row.id, UserRole.USER)).rejects.toThrow(
    NotFoundException,
  );
  expect(findUnique).toHaveBeenCalledWith({
    where: { id: row.id, status: ContentStatus.PUBLISHED },
  });
});
