import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthTokenConfig {
  readonly accessSecret: string;
  readonly refreshSecret: string;
  readonly accessTtl: number;
  readonly refreshTtl: number;

  constructor(config: ConfigService) {
    this.accessSecret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
    this.refreshSecret = config.getOrThrow<string>('JWT_REFRESH_SECRET');
    // Kiểm tra để mỗi loại JWT dùng một khóa HS256 riêng, dài ít nhất 32 byte.
    if (
      Buffer.byteLength(this.accessSecret) < 32 ||
      Buffer.byteLength(this.refreshSecret) < 32 ||
      this.accessSecret === this.refreshSecret
    ) {
      throw new Error(
        'JWT secrets must be distinct and at least 32 bytes each',
      );
    }

    this.accessTtl = readTtl(config, 'JWT_ACCESS_TTL_SECONDS', 900);
    this.refreshTtl = readTtl(config, 'JWT_REFRESH_TTL_SECONDS', 604800);
  }
}

// TTL tính theo giây và dùng giá trị mặc định khi thiếu biến môi trường.
function readTtl(config: ConfigService, key: string, fallback: number): number {
  const seconds = Number(config.get<string>(key) ?? fallback);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new Error(`${key} must be a positive integer in seconds`);
  }
  return seconds;
}
