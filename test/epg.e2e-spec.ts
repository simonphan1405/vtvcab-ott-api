import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaClient, UserRole } from '@prisma/client';
import { createClient } from 'redis';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { CatalogCacheService } from '../src/infrastructure/cache/catalog-cache.service.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { AuthTokenConfig } from '../src/modules/auth/auth-token-config.js';
import { setupSwagger } from '../src/swagger.js';

const databaseUrl = process.env.EPG_TEST_DATABASE_URL;
const redisUrl = process.env.EPG_TEST_REDIS_URL;

describe.skipIf(!databaseUrl)('EPG API (PostgreSQL e2e)', () => {
  const accessSecret = 'epg-e2e-access-secret';
  const prefix = 'EPG-' + randomUUID();
  const base = '/epg-schedules';
  const token = { type: 'bearer' } as const;
  const at = (time: string) => `2040-04-01T${time}:00Z`;
  const query = { from: at('12:00'), to: at('14:00') };
  const channel = (suffix: string, isLive = true) => ({
    code: prefix + suffix,
    name: suffix,
    streamUrl: 'https://example.com/index.m3u8',
    isLive,
  });
  const show = (channelId: string, start: string, end: string) => ({
    channelId,
    programTitle: 'Bản tin',
    startTime: at(start),
    endTime: at(end),
  });
  let app: INestApplication<App>;
  let db: PrismaClient;
  let admin: string;
  let viewer: string;
  let adminId: string;
  let liveId: string;
  let offlineId: string;
  let offlineShowId: string;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    db = new PrismaClient({ datasourceUrl: databaseUrl });
    const [owner, user, live, offline] = await db.$transaction([
      db.user.create({
        data: {
          email: prefix + 'a@example.com',
          fullName: 'Admin',
          passwordHash: 'unused',
          role: UserRole.ADMIN,
        },
      }),
      db.user.create({
        data: {
          email: prefix + 'u@example.com',
          fullName: 'Viewer',
          passwordHash: 'unused',
        },
      }),
      db.channel.create({ data: channel('LIVE') }),
      db.channel.create({ data: channel('OFF', false) }),
    ]);
    liveId = live.id;
    offlineId = offline.id;
    adminId = owner.id;
    const jwt = new JwtService();
    admin = jwt.sign(
      { sub: adminId, type: 'access' },
      { secret: accessSecret },
    );
    viewer = jwt.sign(
      { sub: user.id, type: 'access' },
      { secret: accessSecret },
    );
    await db.epgSchedule.createMany({
      data: [
        show(liveId, '10:00', '12:00'),
        show(liveId, '12:00', '13:00'),
        show(liveId, '13:00', '14:00'),
        show(liveId, '14:00', '15:00'),
      ],
    });
    offlineShowId = (
      await db.epgSchedule.create({ data: show(offlineId, '12:00', '13:00') })
    ).id;
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(db)
      .overrideProvider(AuthTokenConfig)
      .useValue({ accessSecret })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ REDIS_URL: redisUrl ?? '' }))
      .compile();
    app = module.createNestApplication();
    setupSwagger(app, 'local');
    await app.init();
  }, 20_000);

  afterAll(async () => {
    await app?.close();
    if (!db) return;
    try {
      await db.$transaction([
        db.channel.deleteMany({ where: { code: { startsWith: prefix } } }),
        db.user.deleteMany({
          where: {
            email: { startsWith: prefix },
          },
        }),
      ]);
    } finally {
      await db.$disconnect();
    }
  });

  it('lọc giao khoảng, bỏ hai biên và phân trang', async () => {
    const params = { ...query, channelId: liveId, limit: 1 };
    const first = await api()
      .get(base)
      .auth(viewer, token)
      .query(params)
      .expect(200);
    expect(first.body).toMatchObject({
      data: [{ startTime: '2040-04-01T12:00:00.000Z' }],
      meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
    });
    const next = await api()
      .get(base)
      .auth(viewer, token)
      .query({ ...params, page: 2 })
      .expect(200);
    expect(next.body.data).toMatchObject([
      { startTime: '2040-04-01T13:00:00.000Z' },
    ]);
    const overlap = await api()
      .get(base)
      .auth(viewer, token)
      .query({
        ...params,
        from: '2040-04-01T19:30:00+07:00',
        to: at('13:00'),
      })
      .expect(200);
    expect(overlap.body.meta.total).toBe(1);
    expect(overlap.body.data).toMatchObject([
      { startTime: '2040-04-01T12:00:00.000Z' },
    ]);
  });

  it('chỉ ADMIN xem được lịch kênh ngừng phát và có quyền ghi', async () => {
    await api().get(base).query(query).expect(401);
    await api()
      .get(base)
      .auth(viewer, token)
      .query({ ...query, channelId: offlineId })
      .expect(200)
      .expect(({ body }) => expect(body.data).toEqual([]));
    const path = `${base}/${offlineShowId}`;
    await api().get(path).auth(viewer, token).expect(404);
    await api().get(path).auth(admin, token).expect(200);
    await api()
      .post(base)
      .auth(viewer, token)
      .send(show(liveId, '15:00', '16:00'))
      .expect(403);
    await api()
      .patch(path)
      .auth(viewer, token)
      .send({ programTitle: 'Sửa' })
      .expect(403);
    await api().delete(path).auth(viewer, token).expect(403);
  });

  it('tạo, sửa một mốc, chuyển kênh và xóa', async () => {
    const created = await api()
      .post(base)
      .auth(admin, token)
      .send({
        ...show(liveId, '15:00', '16:00'),
        startTime: '2040-04-01T22:00:00+07:00',
        description: 'Mô tả',
      })
      .expect(201);
    expect(created.body).toMatchObject({
      data: { createdById: adminId, startTime: '2040-04-01T15:00:00.000Z' },
    });
    const path = `${base}/${created.body.data.id}`;
    await api().get(path).auth(viewer, token).expect(200);
    await api()
      .patch(path)
      .auth(admin, token)
      .send({ startTime: at('16:30') })
      .expect(400);
    await api()
      .patch(path)
      .auth(admin, token)
      .send({ startTime: at('14:30') })
      .expect(409);
    await api()
      .patch(path)
      .auth(admin, token)
      .send({ channelId: randomUUID() })
      .expect(404);
    const moved = await api()
      .patch(path)
      .auth(admin, token)
      .send({ channelId: offlineId, endTime: at('16:30'), description: null })
      .expect(200);
    expect(moved.body).toMatchObject({
      data: {
        channelId: offlineId,
        endTime: '2040-04-01T16:30:00.000Z',
        description: null,
        createdById: adminId,
      },
    });
    await api().delete(path).auth(admin, token).expect(204, '');
    await api().delete(path).auth(admin, token).expect(404);
  });

  it('từ chối đầu vào sai và kênh đích không tồn tại', async () => {
    for (const params of [
      { from: query.from },
      { to: query.to },
      { from: query.to, to: query.from },
      { ...query, from: '2040-04-01T12:00:00' },
      { ...query, extra: 'x' },
    ]) {
      await api().get(base).auth(admin, token).query(params).expect(400);
    }
    await api()
      .get(base + '/bad-id')
      .auth(admin, token)
      .expect(400);
    await api()
      .post(base)
      .auth(admin, token)
      .send(show(liveId, '17:00', '17:00'))
      .expect(400);
    await api()
      .post(base)
      .auth(admin, token)
      .send({ ...show(liveId, '16:00', '17:00'), createdById: randomUUID() })
      .expect(400);
    await api()
      .patch(`${base}/${offlineShowId}`)
      .auth(admin, token)
      .send({ endTime: null })
      .expect(400);
    await api()
      .post(base)
      .auth(admin, token)
      .send(show(randomUUID(), '16:00', '17:00'))
      .expect(404);
  });

  it('chặn ghi chồng giờ đồng thời, cho nối tiếp và xóa theo kênh', async () => {
    const other = await db.channel.create({ data: channel('RACE') });
    const post = (id: string, start: string, end: string) =>
      api()
        .post(base)
        .auth(admin, token)
        .send(show(id, start, end));
    const results = await Promise.all([
      post(other.id, '17:00', '18:00'),
      post(other.id, '17:00', '18:00'),
    ]);
    expect(
      results.map((result) => result.status).sort((a, b) => a - b),
    ).toEqual([201, 409]);
    expect(results.find((result) => result.status === 409)?.body).toMatchObject(
      { code: 'CONFLICT' },
    );
    await post(other.id, '18:00', '19:00').expect(201);
    await post(liveId, '17:00', '18:00').expect(201);
    await api().delete(`/channels/${other.id}`).auth(admin, token).expect(204);
    expect(await db.epgSchedule.count({ where: { channelId: other.id } })).toBe(
      0,
    );
    expect(
      await db.epgSchedule.count({
        where: { channelId: liveId, startTime: new Date(at('17:00')) },
      }),
    ).toBe(1);
  });

  it('công bố khoảng bắt buộc và lỗi xung đột trên Swagger', async () => {
    const docs = await api().get('/docs-json').expect(200);
    const collection = docs.body.paths[base];
    expect(collection.get.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'from', required: true }),
        expect.objectContaining({ name: 'to', required: true }),
        expect.objectContaining({ name: 'channelId', required: false }),
      ]),
    );
    expect(collection.post.responses['409']).toHaveProperty('content');
  });

  it.skipIf(!redisUrl)(
    'bỏ qua bản cache còn hạn ngay sau khi kênh bị ẩn',
    async () => {
      const redis = createClient({ url: redisUrl });
      redis.on('error', () => {});
      await redis.connect();
      try {
        await vi.waitFor(() =>
          expect(app.get(CatalogCacheService).isReady).toBe(true),
        );
        const owner = await db.user.create({
          data: {
            email: prefix + 'cache@example.com',
            fullName: 'Owner',
            passwordHash: 'unused',
          },
        });
        const fixture = await db.channel.create({ data: channel('CACHE') });
        const schedule = await db.epgSchedule.create({
          data: {
            ...show(fixture.id, '10:00', '11:00'),
            createdById: owner.id,
          },
        });
        const from = '2040-04-01T00:00:00+07:00';
        const to = '2040-04-02T00:00:00+07:00';
        const read = (start = from, end = to) =>
          api()
            .get(base)
            .auth(viewer, token)
            .query({ from: start, to: end, channelId: fixture.id })
            .expect(200);

        const version = async () =>
          (await db.epgCacheVersion.findUniqueOrThrow({ where: { id: 1 } }))
            .version;
        const before = await version();
        const initial = await read();
        expect(initial.body).toMatchObject({
          data: [{ id: schedule.id }],
          meta: { total: 1 },
        });
        const oldKey = `vtvcab:epg:v1:viewer:${before}:${fixture.id}:${Date.parse(from)}:${Date.parse(to)}:1:20`;
        const oldValue = await redis.get(oldKey);
        expect(oldValue).toBeTruthy();
        expect(oldValue).not.toMatch(/^pending:/);

        const findMany = vi.spyOn(db.epgSchedule, 'findMany');
        try {
          const cached = await read(
            new Date(from).toISOString(),
            new Date(to).toISOString(),
          );
          expect(cached.body).toEqual(initial.body);
          expect(findMany).not.toHaveBeenCalled();
        } finally {
          findMany.mockRestore();
        }

        const channelPath = `/channels/${fixture.id}`;
        const setLive = (isLive: boolean) =>
          api()
            .patch(channelPath)
            .auth(admin, token)
            .send({ isLive })
            .expect(200);
        await setLive(false);
        expect(await version()).not.toBe(before);
        expect(await redis.get(oldKey)).toBe(oldValue);
        expect((await read()).body).toMatchObject({
          data: [],
          meta: { total: 0 },
        });

        await setLive(true);
        expect((await read()).body.data[0].createdById).toBe(owner.id);
        await api().delete(`/users/${owner.id}`).auth(admin, token).expect(204);
        expect((await read()).body.data[0].createdById).toBeNull();

        const path = `${base}/${schedule.id}`;
        const stableVersion = await version();
        await api()
          .patch(path)
          .auth(admin, token)
          .send({ startTime: at('11:30') })
          .expect(400);
        expect(await version()).toBe(stableVersion);
        await api()
          .patch(path)
          .auth(admin, token)
          .send({ programTitle: 'Lịch mới' })
          .expect(200);
        expect((await read()).body.data[0].programTitle).toBe('Lịch mới');

        await api().delete(channelPath).auth(admin, token).expect(204);
        expect((await read()).body).toMatchObject({
          data: [],
          meta: { total: 0 },
        });
      } finally {
        redis.destroy();
      }
    },
  );
});
