import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, expect, it, jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import {
  GenericContainer,
  Wait,
  type StartedTestContainer,
} from 'testcontainers';
import { CatalogCacheService } from '../../src/infrastructure/cache/catalog-cache.service.js';
import { PrismaService } from '../../src/infrastructure/database/prisma.service.js';
import { AuthTokenConfig } from '../../src/modules/auth/auth-token-config.js';
import { AuthService } from '../../src/modules/auth/auth.service.js';
import { ChannelService } from '../../src/modules/channels/channel.service.js';
import { QueryChannelDto } from '../../src/modules/channels/dto/query-channel.dto.js';

let postgres: StartedTestContainer;
let redis: StartedTestContainer;
let prisma: PrismaClient;
let module: TestingModule;

beforeAll(async () => {
  postgres = await new GenericContainer('postgres:16')
    .withEnvironment({ POSTGRES_PASSWORD: 'integration' })
    .withExposedPorts(5432)
    .withWaitStrategy(
      Wait.forLogMessage(/database system is ready to accept connections/, 2),
    )
    .start();
  redis = await new GenericContainer('redis:7')
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forLogMessage(/Ready to accept connections/))
    .start();
  const databaseUrl = `postgresql://postgres:integration@${postgres.getHost()}:${postgres.getMappedPort(5432)}/postgres`;
  execFileSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
    {
      env: { ...process.env, DATABASE_URL: databaseUrl },
    },
  );
  prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  const config = new ConfigService({
    REDIS_URL: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`,
    JWT_ACCESS_SECRET: 'integration-access-secret-for-signing-only',
    JWT_REFRESH_SECRET: 'integration-refresh-secret-for-signing-only',
    JWT_ACCESS_TTL_SECONDS: 900,
    JWT_REFRESH_TTL_SECONDS: 3600,
  });
  module = await Test.createTestingModule({
    providers: [
      AuthService,
      AuthTokenConfig,
      JwtService,
      ChannelService,
      CatalogCacheService,
      { provide: PrismaService, useValue: prisma },
      { provide: ConfigService, useValue: config },
    ],
  }).compile();
  await module.init();
  const cache = module.get(CatalogCacheService);
  const deadline = Date.now() + 5000;
  while (!cache.isReady && Date.now() < deadline) await delay(25);
  if (!cache.isReady) throw new Error('Redis chưa sẵn sàng sau 5 giây');
}, 240_000);

afterAll(async () => {
  try {
    await module?.close();
  } finally {
    try {
      await prisma?.$disconnect();
    } finally {
      await Promise.all([redis?.stop(), postgres?.stop()]);
    }
  }
}, 60_000);

it('xác thực JWT và kiểm tra hash đã lưu sau khi đăng nhập', async () => {
  const credentials = {
    email: 'viewer@example.com',
    password: 'correct-password',
  };
  const user = await prisma.user.create({
    data: {
      email: credentials.email,
      fullName: 'Viewer',
      passwordHash: await bcrypt.hash(credentials.password, 4),
    },
  });
  const auth = module.get(AuthService);
  const tokens = await auth.login(credentials);
  const jwt = module.get(JwtService);
  const config = module.get(AuthTokenConfig);
  for (const [type, token, secret] of [
    ['access', tokens.accessToken, config.accessSecret],
    ['refresh', tokens.refreshToken, config.refreshSecret],
  ]) {
    expect(jwt.verify(token, { secret, algorithms: ['HS256'] })).toMatchObject({
      sub: user.id,
      type,
    });
  }
  const expectedHash = createHash('sha256')
    .update(tokens.refreshToken)
    .digest('hex');
  const readUser = () =>
    prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  expect((await readUser()).refreshTokenHash).toBe(expectedHash);
  await expect(
    auth.login({ ...credentials, password: 'wrong' }),
  ).rejects.toThrow(UnauthorizedException);
  expect((await readUser()).refreshTokenHash).toBe(expectedHash);
});

it('đọc từ Redis và nạp lại danh sách sau khi tạo kênh', async () => {
  const channels = module.get(ChannelService);
  const reads = jest.spyOn(prisma, '$transaction');
  const list = () => channels.list(new QueryChannelDto(), UserRole.USER);
  const before = await list();
  expect(reads).toHaveBeenCalledTimes(1);
  expect(await list()).toEqual(before);
  expect(reads).toHaveBeenCalledTimes(1);
  const created = await channels.create({
    code: 'VTV3',
    name: 'VTV3',
    streamUrl: 'https://example.com/live',
  });
  const after = await list();
  expect(after.data).toContainEqual(created);
  expect(after.meta.total).toBe(before.meta.total + 1);
  expect(reads).toHaveBeenCalledTimes(2);
  expect(await list()).toEqual(after);
  expect(reads).toHaveBeenCalledTimes(2);
});
