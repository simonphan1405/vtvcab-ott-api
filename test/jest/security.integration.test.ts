import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  GenericContainer,
  Wait,
  type StartedTestContainer,
} from 'testcontainers';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configureHttpSecurity } from '../../src/infrastructure/security/http-security.js';
import { PrismaService } from '../../src/infrastructure/database/prisma.service.js';
import { AuthTokenConfig } from '../../src/modules/auth/auth-token-config.js';

let redis: StartedTestContainer;
const apps: NestExpressApplication[] = [];

async function waitForLimiter(app: NestExpressApplication) {
  const http = request(app.getHttpServer());
  const deadline = Date.now() + 10_000;
  do {
    const response = await http.get('/');
    if (response.headers['x-ratelimit-limit']) return;
    await delay(50);
  } while (Date.now() < deadline);
  throw new Error('Bộ giới hạn chưa sẵn sàng');
}

beforeAll(async () => {
  redis = await new GenericContainer('redis:7')
    // Giữ nguyên cổng Docker khi khởi động lại tiến trình Redis.
    .withCommand([
      'sh',
      '-c',
      'while redis-server --protected-mode no; do sleep 1; done',
    ])
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forLogMessage(/Ready to accept connections/))
    .start();
  for (const proxies of ['', '127.0.0.1/32']) {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          REDIS_URL: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`,
          APP_ENV: 'security-test',
          TRUST_PROXY_CIDRS: proxies,
          RATE_LIMIT_AUTH_PER_MINUTE: 5,
          RATE_LIMIT_PER_MINUTE: 120,
        }),
      )
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(AuthTokenConfig)
      .useValue({ accessSecret: 'integration-access-secret' })
      .compile();
    const app = module.createNestApplication<NestExpressApplication>();
    apps.push(app);
    configureHttpSecurity(app);
    await app.init();
    await waitForLimiter(app);
  }
}, 120_000);

afterAll(async () => {
  try {
    await Promise.all(apps.map((app) => app.close()));
  } finally {
    await redis?.stop();
  }
}, 60_000);

it('chia sẻ cửa sổ giữa các instance, phân biệt handler và proxy tin cậy', async () => {
  const clients = apps.map((app) => request(app.getHttpServer()));
  const replies = await Promise.all(
    Array.from({ length: 6 }, (_, i) => clients[i % 2].post('/auth/login')),
  );
  expect(replies.filter((r) => r.status === 400)).toHaveLength(5);
  const blocked = replies.filter((r) => r.status === 429);
  expect(blocked).toHaveLength(1);
  expect(blocked[0].body.code).toBe('TOO_MANY_REQUESTS');
  const remaining = Number(blocked[0].headers['retry-after']);
  expect(remaining).toBeGreaterThan(0);
  expect(remaining).toBeLessThanOrEqual(60);
  await clients[0].post('/auth/register').expect(400);
  await clients[0]
    .post('/auth/login')
    .set('X-Forwarded-For', '192.0.2.1')
    .expect(429);
  await clients[1]
    .post('/auth/login')
    .set('X-Forwarded-For', '192.0.2.1')
    .expect(400);

  // Rút ngắn TTL trong Redis riêng của test để xác nhận request bị chặn không gia hạn khóa.
  const keys = await redis.exec([
    'redis-cli',
    '--scan',
    '--pattern',
    'vtvcab:rate-limit:security-test:*',
  ]);
  for (const key of keys.output.trim().split(/\s+/)) {
    await redis.exec(['redis-cli', 'PEXPIRE', key, '1500']);
  }
  const retry = await clients[0].post('/auth/login').expect(429);
  expect(Number(retry.headers['retry-after'])).toBeLessThanOrEqual(2);
  await delay(1550);
  await clients[1].post('/auth/login').expect(400);
}, 20_000);

it('giới hạn thời gian chờ Redis và phục hồi sau khi khởi động lại Redis', async () => {
  const http = request(apps[0].getHttpServer());
  await redis.exec(['redis-cli', 'CLIENT', 'PAUSE', '5000', 'ALL']);
  for (const route of ['/auth/login', '/auth/register']) {
    await http.post(route).timeout(1500).expect(503);
  }
  await http.get('/').timeout(1500).expect(200);
  await http.get('/auth/me').timeout(1500).expect(401);
  const shutdown = await redis.exec(['redis-cli', 'SHUTDOWN', 'NOSAVE']);
  expect(shutdown.exitCode).toBe(0);
  await Promise.all(apps.map(waitForLimiter));
  for (const app of apps) {
    await request(app.getHttpServer())
      .post('/auth/login')
      .expect(400)
      .expect('X-RateLimit-Limit', '5');
  }
}, 60_000);
