import {
  Injectable,
  ServiceUnavailableException,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { ThrottlerGuard, type ThrottlerModuleOptions } from '@nestjs/throttler';
import {
  RateLimitUnavailable,
  RedisThrottlerStorage,
} from './redis-throttler.storage.js';

const AUTH_LIMIT = 'vtvcab:auth-rate-limit';
export const AuthRateLimit = () => SetMetadata(AUTH_LIMIT, true);

function isAuthLimited(context: ExecutionContext): boolean {
  return Reflect.getMetadata(AUTH_LIMIT, context.getHandler()) === true;
}

export function rateLimitOptions(
  config: ConfigService,
): ThrottlerModuleOptions {
  function limit(name: string, fallback: number): number {
    const value = Number(config.get(name) ?? fallback);
    if (!Number.isSafeInteger(value) || value < 1)
      throw new Error(`${name} phải là số nguyên dương`);
    return value;
  }
  const regular = limit('RATE_LIMIT_PER_MINUTE', 120);
  const auth = limit('RATE_LIMIT_AUTH_PER_MINUTE', 5);
  return {
    storage: new RedisThrottlerStorage(
      config.get<string>('REDIS_URL')?.trim(),
      config.get('APP_ENV') || 'default',
    ),
    ipv6SubnetPrefix: 128,
    throttlers: [
      {
        ttl: 60_000,
        limit: (context) => (isAuthLimited(context) ? auth : regular),
      },
    ],
  };
}

@Injectable()
export class ApiThrottlerGuard extends ThrottlerGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      return await super.canActivate(context);
    } catch (error) {
      if (!(error instanceof RateLimitUnavailable)) throw error;
      if (isAuthLimited(context)) throw new ServiceUnavailableException();
      return true;
    }
  }
}
