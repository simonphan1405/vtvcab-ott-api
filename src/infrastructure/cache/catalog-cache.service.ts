import { randomUUID } from 'node:crypto';
import { deserialize, serialize } from 'node:v8';
import { Injectable, Logger } from '@nestjs/common';
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

const keys = {
  categories: 'vtvcab:catalog:v1:categories:default',
  channels: 'vtvcab:catalog:v1:channels:viewer:default',
  vod: 'vtvcab:catalog:v1:vod:viewer:default',
};
type Catalog = keyof typeof keys;

const TTL_MS = 60_000;
const PENDING_PREFIX = 'pending:';

// Chỉ ghi nếu marker của lượt đọc vẫn tồn tại. DEL sau khi ghi DB sẽ loại cả dữ liệu lẫn marker cũ.
const STORE_IF_CURRENT = `
  if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
  end
`;

@Injectable()
export class CatalogCacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CatalogCacheService.name);
  private readonly client?: ReturnType<typeof createClient>;

  constructor(config: ConfigService) {
    const url = config.get<string>('REDIS_URL')?.trim();
    if (url) {
      this.client = createClient({
        url,
        disableOfflineQueue: true,
        commandOptions: { timeout: 200 },
        socket: { connectTimeout: 1_000 },
      });
      this.client.on('error', () => this.logger.debug('Kết nối Redis gặp lỗi'));
    }
  }

  onModuleInit() {
    // PostgreSQL vẫn phục vụ yêu cầu trong lúc Redis kết nối hoặc kết nối lại.
    void this.client?.connect().catch(() => {
      if (this.client?.isOpen) this.logger.warn('Không thể kết nối Redis');
    });
  }

  onModuleDestroy() {
    if (this.client?.isOpen) this.client.destroy();
  }

  get isReady(): boolean {
    return this.client?.isReady ?? false;
  }

  getOrLoad<T>(catalog: Catalog, load: () => Promise<T>): Promise<T> {
    return this.getOrLoadKey(keys[catalog], load);
  }

  getOrLoadEpg<T>(
    version: string,
    queryKey: string,
    load: () => Promise<T>,
  ): Promise<T> {
    return this.getOrLoadKey(
      `vtvcab:epg:v1:viewer:${version}:${queryKey}`,
      load,
    );
  }

  private async getOrLoadKey<T>(
    key: string,
    load: () => Promise<T>,
  ): Promise<T> {
    const client = this.client;
    if (!client?.isReady) return load();

    let marker: string | undefined;
    try {
      const cached = await client.get(key);
      if (cached === null) {
        const candidate = `${PENDING_PREFIX}${randomUUID()}`;
        if (await client.set(key, candidate, { NX: true, PX: TTL_MS })) {
          marker = candidate;
        }
      } else if (cached.startsWith(PENDING_PREFIX)) {
        marker = cached;
      } else {
        return deserialize(Buffer.from(cached, 'base64')) as T;
      }
    } catch {
      this.logger.debug(`Không đọc được cache ${key}`);
    }

    const result = await load();
    if (marker !== undefined) {
      try {
        // Định dạng tuần tự hóa giữ nguyên kiểu Date. TTL tính từ trước khi đọc DB.
        await client.eval(STORE_IF_CURRENT, {
          keys: [key],
          arguments: [marker, serialize(result).toString('base64')],
        });
      } catch {
        this.logger.debug(`Không thể nạp cache ${key}`);
      }
    }
    return result;
  }

  async invalidate(catalog: Catalog): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.del(keys[catalog]);
    } catch {
      this.logger.warn(`Không thể vô hiệu hóa cache ${catalog} sau khi ghi DB`);
    }
  }
}
