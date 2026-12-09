import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, expect, it, jest } from '@jest/globals';
import { type INestApplication, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaClient, UserRole } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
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
let app: INestApplication<App>;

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
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(ConfigService)
    .useValue(config)
    .compile();
  app = module.createNestApplication();
  await app.init();
  const cache = app.get(CatalogCacheService);
  const deadline = Date.now() + 5000;
  while (!cache.isReady && Date.now() < deadline) await delay(25);
  if (!cache.isReady) throw new Error('Redis chưa sẵn sàng sau 5 giây');
}, 240_000);

afterAll(async () => {
  try {
    await app?.close();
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
  const auth = app.get(AuthService);
  const tokens = await auth.login(credentials);
  const jwt = app.get(JwtService);
  const config = app.get(AuthTokenConfig);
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
  const channels = app.get(ChannelService);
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

it('đăng ký, xoay vòng rồi thu hồi refresh token qua HTTP', async () => {
  const api = request(app.getHttpServer());
  const login = { email: 'session@example.com', password: 'TestPassword123!' };
  const registration = { ...login, fullName: 'Viewer' };
  const registered = await api
    .post('/auth/register')
    .send(registration)
    .expect(201);
  expect(registered.body).toEqual({
    id: expect.any(String),
    email: login.email,
    fullName: 'Viewer',
    role: 'USER',
  });
  await api.post('/auth/register').send(registration).expect(409);
  const signedIn = await api.post('/auth/login').send(login).expect(200);
  const original = { refreshToken: signedIn.body.refreshToken };
  const refreshed = await api.post('/auth/refresh').send(original).expect(200);
  const current = { refreshToken: refreshed.body.refreshToken };
  expect(current.refreshToken).not.toBe(original.refreshToken);
  await api.post('/auth/logout').send(original).expect(401);
  await api.post('/auth/refresh').send(original).expect(401);
  await api.post('/auth/logout').send(current).expect(204);
  await api.post('/auth/refresh').send(current).expect(401);
  const user = await prisma.user.findUniqueOrThrow({
    where: { email: login.email },
  });
  expect(user.refreshTokenHash).toBeNull();
});

it('nạp cache danh sách VOD qua HTTP và cập nhật sau khi admin tạo video', async () => {
  const api = request(app.getHttpServer());
  const jwt = app.get(JwtService);
  const config = app.get(AuthTokenConfig);
  const bearer = async (role: UserRole) => {
    const user = await prisma.user.create({
      data: {
        role,
        email: role + '@example.com',
        fullName: role,
        passwordHash: 'unused',
      },
    });
    return (
      'Bearer ' +
      jwt.sign(
        { sub: user.id, type: 'access' },
        { secret: config.accessSecret },
      )
    );
  };
  const viewer = await bearer(UserRole.USER);
  const admin = await bearer(UserRole.ADMIN);
  const category = await prisma.category.create({
    data: { name: 'Tin tức', slug: 'news' },
  });
  const input = {
    categoryId: category.id,
    title: 'Tin mới',
    slug: 'tin-moi',
    videoUrl: 'https://example.com/news.mp4',
    status: 'PUBLISHED',
  };
  await api.post('/vod').send(input).expect(401);
  const reads = jest.spyOn(prisma, '$transaction');
  const list = () => api.get('/vod').set('Authorization', viewer).expect(200);
  const before = await list();
  expect(reads).toHaveBeenCalledTimes(1);
  expect((await list()).body).toEqual(before.body);
  expect(reads).toHaveBeenCalledTimes(1);
  const created = await api
    .post('/vod')
    .set('Authorization', admin)
    .send(input)
    .expect(201);
  const after = await list();
  expect(after.body.data).toContainEqual(
    expect.objectContaining({ id: created.body.data.id, viewCount: '0' }),
  );
  expect(after.body.meta.total).toBe(before.body.meta.total + 1);
  expect(reads).toHaveBeenCalledTimes(2);
  expect((await list()).body).toEqual(after.body);
  expect(reads).toHaveBeenCalledTimes(2);
});
