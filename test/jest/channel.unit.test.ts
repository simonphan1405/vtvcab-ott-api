import { beforeEach, expect, it, jest } from '@jest/globals';
import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, UserRole } from '@prisma/client';
import { CatalogCacheService } from '../../src/infrastructure/cache/catalog-cache.service.js';
import { PrismaService } from '../../src/infrastructure/database/prisma.service.js';
import { ChannelService } from '../../src/modules/channels/channel.service.js';
import { QueryChannelDto } from '../../src/modules/channels/dto/query-channel.dto.js';

const input = {
  code: 'VTV3',
  name: 'VTV3',
  streamUrl: 'https://example.com/live',
};
const row = { ...input, id: 'channel' };
const create = jest.fn(async () => row);
const findMany = jest.fn(async (_args: unknown) => [row]);
const count = jest.fn(async (_args: unknown) => 1);
const invalidate = jest.fn(async (_key: string) => {});
const getOrLoad = jest.fn(async (_key: string, load: () => Promise<unknown>) =>
  load(),
);
let channels: ChannelService;

beforeEach(async () => {
  jest.clearAllMocks();
  const module = await Test.createTestingModule({
    providers: [
      ChannelService,
      { provide: CatalogCacheService, useValue: { invalidate, getOrLoad } },
      {
        provide: PrismaService,
        useValue: {
          channel: { create, findMany, count },
          $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
        },
      },
    ],
  }).compile();
  channels = module.get(ChannelService);
});

it('xóa cache channels sau khi ghi thành công', async () => {
  let finishWrite!: (value: typeof row) => void;
  create.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishWrite = resolve;
      }),
  );
  const pending = channels.create(input);
  expect(invalidate).not.toHaveBeenCalled();
  finishWrite(row);
  await expect(pending).resolves.toEqual(row);
  expect(invalidate).toHaveBeenCalledWith('channels');
});

it('báo xung đột mã kênh và giữ cache khi ghi thất bại', async () => {
  create.mockRejectedValueOnce(
    new Prisma.PrismaClientKnownRequestError('Duplicate', {
      code: 'P2002',
      clientVersion: Prisma.prismaVersion.client,
    }),
  );
  await expect(channels.create(input)).rejects.toThrow(ConflictException);
  expect(invalidate).not.toHaveBeenCalled();
});

it('dùng cache cho danh sách mặc định và chỉ tải kênh đang phát', async () => {
  await channels.list(new QueryChannelDto(), UserRole.USER);
  expect(getOrLoad).toHaveBeenCalledWith('channels', expect.any(Function));
  expect(findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { isLive: true } }),
  );
  expect(count).toHaveBeenCalledWith({ where: { isLive: true } });
});

it.each([
  [UserRole.USER, { search: 'VTV' }],
  [UserRole.USER, { page: 2 }],
  [UserRole.ADMIN, {}],
] as const)('truy vấn trực tiếp cho %s với %j', async (role, overrides) => {
  await channels.list(Object.assign(new QueryChannelDto(), overrides), role);
  expect(getOrLoad).not.toHaveBeenCalled();
  expect(findMany).toHaveBeenCalledTimes(1);
});
