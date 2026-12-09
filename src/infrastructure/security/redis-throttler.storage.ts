import {
  Logger,
  type OnModuleInit,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { createClient } from 'redis';

// Redis xử lý toàn bộ script nguyên tử; chỉ lượt đầu tiên đặt hạn cho cửa sổ.
const INCREMENT = `
  local hits = redis.call('INCR', KEYS[1])
  if hits == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
  return {hits, redis.call('PTTL', KEYS[1])}
`;
const TIMEOUT_MS = 250;

export class RateLimitUnavailable extends Error {}

export class RedisThrottlerStorage
  implements ThrottlerStorage, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private readonly client?: ReturnType<typeof createClient>;
  private unavailable = false;

  constructor(
    url: string | undefined,
    private readonly environment: string,
  ) {
    if (url) {
      this.client = createClient({
        url,
        disableOfflineQueue: true,
        commandsQueueMaxLength: 4096,
        commandOptions: { timeout: TIMEOUT_MS },
        socket: { connectTimeout: 1000 },
      });
      this.client.on('error', () => this.markUnavailable());
    }
  }

  onModuleInit() {
    if (this.client)
      void this.client.connect().catch(() => this.markUnavailable());
    else this.markUnavailable();
  }

  onModuleDestroy() {
    if (this.client?.isOpen) this.client.destroy();
  }

  private markUnavailable() {
    if (!this.unavailable) this.logger.warn('Redis chưa thể kiểm tra hạn mức');
    this.unavailable = true;
  }

  async increment(key: string, ttl: number, limit: number) {
    let timer: NodeJS.Timeout | undefined;
    try {
      if (!this.client?.isReady) throw new RateLimitUnavailable();
      const command = this.client.eval(INCREMENT, {
        keys: [`vtvcab:rate-limit:${this.environment}:${key}`],
        arguments: [String(ttl)],
      });
      // Timeout của hàng đợi Redis chỉ áp dụng đến khi gửi lệnh, nên giới hạn cả thời gian chờ phản hồi.
      const result = (await Promise.race([
        command,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new RateLimitUnavailable()),
            TIMEOUT_MS,
          );
        }),
      ])) as [number, number];
      const [totalHits, remainingMs] = result;
      const timeToExpire = Math.max(1, Math.ceil(remainingMs / 1000));
      if (this.unavailable)
        this.logger.log('Redis đã khôi phục kiểm tra hạn mức');
      this.unavailable = false;
      return {
        totalHits,
        timeToExpire,
        isBlocked: totalHits > limit,
        timeToBlockExpire: timeToExpire,
      };
    } catch {
      this.markUnavailable();
      throw new RateLimitUnavailable();
    } finally {
      clearTimeout(timer);
    }
  }
}
