import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaClient, UserRole } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { AuthTokenConfig } from '../src/modules/auth/auth-token-config.js';

const databaseUrl = process.env.CHANNEL_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('Channel API (PostgreSQL e2e)', () => {
  const prefix = `CH-${randomUUID().slice(0, 8)}-`;
  const accessSecret = 'channel-e2e-access-secret';
  const jwt = new JwtService();
  const streamUrl = 'https://example.com/live/index.m3u8';
  const body = (code: string) => ({
    code: prefix + code,
    name: 'Kênh Thể thao',
    streamUrl,
  });
  let prisma: PrismaClient;
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let liveId: string;
  let offlineId: string;

  beforeAll(async () => {
    prisma = new PrismaClient({ datasourceUrl: databaseUrl });
    const [adminUser, viewerUser, live, offline] = await prisma.$transaction([
      prisma.user.create({
        data: {
          email: `${prefix}admin@example.com`,
          fullName: 'Admin',
          passwordHash: 'test-only',
          role: UserRole.ADMIN,
        },
      }),
      prisma.user.create({
        data: {
          email: `${prefix}viewer@example.com`,
          fullName: 'Viewer',
          passwordHash: 'test-only',
        },
      }),
      prisma.channel.create({
        data: { ...body('VTV3'), createdAt: new Date('2026-01-02T00:00:00Z') },
      }),
      prisma.channel.create({ data: { ...body('VTV6'), isLive: false } }),
      prisma.channel.create({
        data: {
          ...body('VTV9'),
          name: 'Tin tức',
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      }),
    ]);
    admin = jwt.sign(
      { sub: adminUser.id, type: 'access' },
      { secret: accessSecret },
    );
    viewer = jwt.sign(
      { sub: viewerUser.id, type: 'access' },
      { secret: accessSecret },
    );
    liveId = live.id;
    offlineId = offline.id;

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(AuthTokenConfig)
      .useValue({ accessSecret })
      .compile();
    app = module.createNestApplication();
    await app.init();
  }, 20_000);

  afterAll(async () => {
    try {
      await app?.close();
      if (prisma) {
        await prisma.$transaction([
          prisma.channel.deleteMany({
            where: { code: { startsWith: prefix } },
          }),
          prisma.user.deleteMany({
            where: {
              email: {
                in: [
                  `${prefix}admin@example.com`,
                  `${prefix}viewer@example.com`,
                ],
              },
            },
          }),
        ]);
      }
    } finally {
      await prisma?.$disconnect();
    }
  });

  const api = () => request(app.getHttpServer());

  it('phân trang và tìm theo tên hoặc mã; chỉ ADMIN được lọc trạng thái', async () => {
    const query = { search: `${prefix.toLowerCase()}vtv`, limit: 1 };
    const first = await api()
      .get('/channels')
      .auth(viewer, { type: 'bearer' })
      .query(query)
      .expect(200);
    expect(first.body).toMatchObject({
      data: [{ id: liveId }],
      meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
    });
    const second = await api()
      .get('/channels')
      .auth(viewer, { type: 'bearer' })
      .query({ ...query, page: 2 })
      .expect(200);
    expect(second.body).toMatchObject({ data: [{ name: 'Tin tức' }] });
    const noMore = await api()
      .get('/channels')
      .auth(viewer, { type: 'bearer' })
      .query({ ...query, page: 3 })
      .expect(200);
    expect(noMore.body.data).toEqual([]);

    const offline = await api()
      .get('/channels')
      .auth(admin, { type: 'bearer' })
      .query({ ...query, isLive: false })
      .expect(200);
    expect(offline.body).toMatchObject({
      data: [{ id: offlineId, isLive: false }],
      meta: { total: 1 },
    });
    const byName = await api()
      .get('/channels')
      .auth(admin, { type: 'bearer' })
      .query({ search: 'THỂ THAO', isLive: true })
      .expect(200);
    expect(byName.body.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: liveId })]),
    );
    expect(byName.body.data).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: offlineId })]),
    );
    expect(byName.body.meta).toMatchObject({ page: 1, limit: 20 });
    await api()
      .get('/channels?isLive=true')
      .auth(viewer, { type: 'bearer' })
      .expect(403);
  });

  it('yêu cầu xác thực, giới hạn kênh xem được và chặn người dùng thường ghi', async () => {
    await api().get('/channels').expect(401);
    await api()
      .get(`/channels/${liveId}`)
      .auth(viewer, { type: 'bearer' })
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({ data: { id: liveId, isLive: true } });
      });
    await api()
      .get(`/channels/${offlineId}`)
      .auth(viewer, { type: 'bearer' })
      .expect(404);
    await api()
      .get(`/channels/${offlineId}`)
      .auth(admin, { type: 'bearer' })
      .expect(200);
    await api()
      .post('/channels')
      .auth(viewer, { type: 'bearer' })
      .send(body('FORBIDDEN'))
      .expect(403);
    await api()
      .patch(`/channels/${liveId}`)
      .auth(viewer, { type: 'bearer' })
      .send({ isLive: false })
      .expect(403);
    await api()
      .delete(`/channels/${liveId}`)
      .auth(viewer, { type: 'bearer' })
      .expect(403);
  });

  it('tạo và cập nhật từng phần; xử lý mã kênh trùng', async () => {
    const logoUrl = 'https://example.com/logo.png';
    const created = await api()
      .post('/channels')
      .auth(admin, { type: 'bearer' })
      .send({ ...body('NEW'), logoUrl })
      .expect(201);
    expect(created.body).toMatchObject({
      data: { ...body('NEW'), logoUrl, isLive: true },
    });
    const id = created.body.data.id as string;
    await api()
      .post('/channels')
      .auth(admin, { type: 'bearer' })
      .send(body('NEW'))
      .expect(409, {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'Channel code already exists',
      });
    await api()
      .patch(`/channels/${id}`)
      .auth(admin, { type: 'bearer' })
      .send({ code: prefix + 'VTV3' })
      .expect(409);
    await api()
      .patch(`/channels/${id}`)
      .auth(admin, { type: 'bearer' })
      .send({ isLive: false, logoUrl: null })
      .expect(200)
      .expect(({ body: response }) => {
        expect(response).toMatchObject({
          data: { ...body('NEW'), logoUrl: null, isLive: false },
        });
      });
    await api()
      .patch(`/channels/${id}`)
      .auth(admin, { type: 'bearer' })
      .send({ name: 'Tên mới' })
      .expect(200)
      .expect(({ body: response }) => expect(response.data.isLive).toBe(false));
  });

  it('từ chối tham số và dữ liệu sai, trả 404 cho ID không tồn tại', async () => {
    for (const query of [
      'page=0',
      'limit=101',
      'isLive=0',
      'isLive=TRUE',
      'isLive=true&isLive=false',
      'unknown=1',
    ]) {
      await api()
        .get(`/channels?${query}`)
        .auth(admin, { type: 'bearer' })
        .expect(400)
        .expect(({ body }) =>
          expect(body).toMatchObject({
            code: 'VALIDATION_ERROR',
            details: expect.any(Array),
          }),
        );
    }
    await api()
      .get('/channels/not-a-uuid')
      .auth(admin, { type: 'bearer' })
      .expect(400);
    await api()
      .post('/channels')
      .auth(admin, { type: 'bearer' })
      .send({ ...body('BAD'), streamUrl: 'ftp://example.com/file' })
      .expect(400);
    await api()
      .post('/channels')
      .auth(admin, { type: 'bearer' })
      .send({ ...body('BAD'), createdAt: new Date() })
      .expect(400);
    for (const payload of [
      { code: null },
      { isLive: null },
      { streamUrl: null },
      { name: ' ' },
    ]) {
      await api()
        .patch(`/channels/${liveId}`)
        .auth(admin, { type: 'bearer' })
        .send(payload)
        .expect(400);
    }
    const missing = randomUUID();
    await api()
      .get(`/channels/${missing}`)
      .auth(admin, { type: 'bearer' })
      .expect(404);
    await api()
      .patch(`/channels/${missing}`)
      .auth(admin, { type: 'bearer' })
      .send({ isLive: false })
      .expect(404);
    await api()
      .delete(`/channels/${missing}`)
      .auth(admin, { type: 'bearer' })
      .expect(404);
  });

  it('xóa vĩnh viễn kênh và mọi lịch EPG của kênh đó', async () => {
    const removed = await prisma.channel.create({ data: body('REMOVE') });
    const retained = await prisma.channel.create({ data: body('KEEP') });
    const schedule = {
      programTitle: 'Bản tin',
      startTime: new Date('2026-01-01T10:00:00Z'),
      endTime: new Date('2026-01-01T11:00:00Z'),
    };
    await prisma.epgSchedule.createMany({
      data: [
        { ...schedule, channelId: removed.id },
        {
          ...schedule,
          channelId: removed.id,
          programTitle: 'Bản tin 2',
          startTime: schedule.endTime,
          endTime: new Date('2026-01-01T12:00:00Z'),
        },
        { ...schedule, channelId: retained.id },
      ],
    });

    await api()
      .delete(`/channels/${removed.id}`)
      .auth(admin, { type: 'bearer' })
      .expect(204, '');
    await api()
      .get(`/channels/${removed.id}`)
      .auth(admin, { type: 'bearer' })
      .expect(404);
    expect(
      await prisma.channel.findUnique({ where: { id: removed.id } }),
    ).toBeNull();
    expect(
      await prisma.epgSchedule.count({ where: { channelId: removed.id } }),
    ).toBe(0);
    expect(
      await prisma.channel.findUnique({ where: { id: retained.id } }),
    ).not.toBeNull();
    expect(
      await prisma.epgSchedule.count({ where: { channelId: retained.id } }),
    ).toBe(1);
  });
});
