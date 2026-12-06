import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';
import { CatalogCacheService } from './catalog-cache.service.js';

vi.mock('redis', () => ({ createClient: vi.fn() }));

function setup() {
  const entries = new Map<string, string>();
  const client = {
    isReady: true,
    on: vi.fn(),
    get: vi.fn(async (key: string) => entries.get(key) ?? null),
    set: vi.fn(async (key: string, value: string) => {
      if (entries.has(key)) return null;
      entries.set(key, value);
      return 'OK';
    }),
    eval: vi.fn(
      async (_, options: { keys: [string]; arguments: [string, string] }) => {
        const [key] = options.keys;
        const [marker, value] = options.arguments;
        if (entries.get(key) === marker) entries.set(key, value);
      },
    ),
    del: vi.fn(async (key: string) => entries.delete(key)),
  };
  vi.mocked(createClient).mockReturnValue(
    client as unknown as ReturnType<typeof createClient>,
  );
  const cache = new CatalogCacheService(
    new ConfigService({ REDIS_URL: 'redis://localhost' }),
  );
  return { cache, client };
}

describe('CatalogCacheService', () => {
  it('phục vụ lại danh sách và phân trang, giữ kiểu ngày tháng', async () => {
    const { cache, client } = setup();
    const list = {
      data: [
        { createdAt: new Date('2026-01-01'), viewCount: '9007199254740993' },
      ],
      meta: { total: 1 },
    };
    const load = vi.fn().mockResolvedValue(list);
    expect(await cache.getOrLoad('vod', load)).toEqual(list);
    expect(await cache.getOrLoad('vod', load)).toEqual(list);
    expect(load).toHaveBeenCalledTimes(1);
    expect(client.set).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      {
        NX: true,
        PX: 60_000,
      },
    );
  });

  it('xóa đúng nhóm và tránh nạp lại dữ liệu từ lượt đọc cũ', async () => {
    const { cache } = setup();
    let finishOldRead!: (value: string) => void;
    const oldResult = new Promise<string>((resolve) => {
      finishOldRead = resolve;
    });
    const categoryLoad = vi.fn().mockResolvedValue([]);
    await cache.getOrLoad('categories', categoryLoad);
    const oldLoad = vi.fn().mockReturnValue(oldResult);
    const oldRequest = cache.getOrLoad('channels', oldLoad);
    await vi.waitFor(() => expect(oldLoad).toHaveBeenCalledTimes(1));

    await cache.invalidate('channels');
    finishOldRead('cũ');
    expect(await oldRequest).toBe('cũ');

    const newLoad = vi.fn().mockResolvedValue('mới');
    expect(await cache.getOrLoad('channels', newLoad)).toBe('mới');
    expect(await cache.getOrLoad('channels', newLoad)).toBe('mới');
    expect(newLoad).toHaveBeenCalledTimes(1);
    await cache.getOrLoad('categories', categoryLoad);
    expect(categoryLoad).toHaveBeenCalledTimes(1);
  });

  it('đọc PostgreSQL khi Redis lỗi và không biến lỗi xóa cache thành lỗi API', async () => {
    const { cache, client } = setup();
    client.get.mockRejectedValueOnce(new Error('Redis offline'));
    client.del.mockRejectedValueOnce(new Error('Redis offline'));
    const load = vi.fn().mockResolvedValue([]);
    await expect(cache.getOrLoad('categories', load)).resolves.toEqual([]);
    expect(load).toHaveBeenCalledTimes(1);
    await expect(cache.invalidate('categories')).resolves.toBeUndefined();
  });
});
