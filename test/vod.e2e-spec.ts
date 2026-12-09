import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ContentStatus, PrismaClient, UserRole } from '@prisma/client';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { getStorageToken, ThrottlerStorageService } from '@nestjs/throttler';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { AuthTokenConfig } from '../src/modules/auth/auth-token-config.js';

const databaseUrl = process.env.VOD_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('Vod API (PostgreSQL e2e)', () => {
  const suffix = randomUUID();
  const accessSecret = 'vod-e2e-access-secret';
  const refreshSecret = 'vod-e2e-refresh-secret';
  const jwt = new JwtService();
  let prisma: PrismaClient;
  let app: INestApplication<App>;
  let adminId: string;
  let userId: string;
  let categoryId: number;
  let publishedId: string;
  let draftId: string;
  let adminToken: string;
  let userToken: string;

  const payload = (slug: string) => ({
    title: 'Bóng đá cuối tuần',
    slug: `${slug}-${suffix}`,
    categoryId,
    videoUrl: 'https://media.example.com/sport.mp4',
  });

  beforeAll(async () => {
    prisma = new PrismaClient({ datasourceUrl: databaseUrl });
    const [admin, user, category, otherCategory] = await Promise.all([
      prisma.user.create({
        data: {
          email: `admin-${suffix}@example.com`,
          fullName: 'Admin',
          passwordHash: 'test-only',
          role: UserRole.ADMIN,
        },
      }),
      prisma.user.create({
        data: {
          email: `user-${suffix}@example.com`,
          fullName: 'Viewer',
          passwordHash: 'test-only',
        },
      }),
      prisma.category.create({
        data: { name: 'Sport', slug: `sport-${suffix}` },
      }),
      prisma.category.create({
        data: { name: 'Other', slug: `other-${suffix}` },
      }),
    ]);
    adminId = admin.id;
    userId = user.id;
    categoryId = category.id;
    const [published, draft] = await prisma.$transaction([
      prisma.vodContent.create({
        data: {
          ...payload('published'),
          status: ContentStatus.PUBLISHED,
          viewCount: 9_007_199_254_740_993n,
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      }),
      prisma.vodContent.create({ data: { ...payload('draft') } }),
      prisma.vodContent.create({
        data: {
          ...payload('other-category'),
          categoryId: otherCategory.id,
          status: ContentStatus.PUBLISHED,
        },
      }),
      prisma.vodContent.create({
        data: { ...payload('archive'), status: ContentStatus.ARCHIVED },
      }),
      prisma.vodContent.create({
        data: {
          ...payload('other-title'),
          title: 'Tin tức hôm nay',
          status: ContentStatus.PUBLISHED,
        },
      }),
      prisma.vodContent.create({
        data: {
          ...payload('newer'),
          title: 'Bóng chuyền',
          status: ContentStatus.PUBLISHED,
          createdAt: new Date('2026-02-01T00:00:00Z'),
        },
      }),
    ]);
    publishedId = published.id;
    draftId = draft.id;
    adminToken = jwt.sign(
      { sub: adminId, type: 'access' },
      { secret: accessSecret },
    );
    userToken = jwt.sign(
      { sub: userId, type: 'access' },
      { secret: accessSecret },
    );

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getStorageToken())
      .useClass(ThrottlerStorageService)
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(AuthTokenConfig)
      .useValue({ accessSecret, refreshSecret })
      .compile();
    app = module.createNestApplication();
    await app.init();
  }, 20_000);

  afterAll(async () => {
    await app?.close();
    if (!prisma) return;
    try {
      // Chỉ dọn các bản ghi mang hậu tố của lần chạy này.
      await prisma.$transaction([
        prisma.vodContent.deleteMany({ where: { slug: { endsWith: suffix } } }),
        prisma.category.deleteMany({ where: { slug: { endsWith: suffix } } }),
        prisma.user.deleteMany({
          where: { email: { endsWith: `-${suffix}@example.com` } },
        }),
      ]);
    } finally {
      await prisma.$disconnect();
    }
  });

  const api = () => request(app.getHttpServer());
  const bearer = (token: string) => `Bearer ${token}`;

  it('phân trang và kết hợp danh mục, trạng thái, tiêu đề', async () => {
    const query = { categoryId, search: 'BÓNG', limit: 1 };
    const first = await api()
      .get('/vod')
      .set('Authorization', bearer(userToken))
      .query(query)
      .expect(200);
    expect(first.body).toMatchObject({
      data: [{ title: 'Bóng chuyền' }],
      meta: { page: 1, limit: 1, total: 2, totalPages: 2 },
    });
    const second = await api()
      .get('/vod')
      .set('Authorization', bearer(userToken))
      .query({ ...query, page: 2 })
      .expect(200);
    expect(second.body).toMatchObject({
      data: [{ id: publishedId, viewCount: '9007199254740993' }],
    });
    const draft = await api()
      .get('/vod')
      .set('Authorization', bearer(adminToken))
      .query({ ...query, status: 'DRAFT' })
      .expect(200);
    expect(draft.body).toMatchObject({
      data: [{ id: draftId, status: 'DRAFT' }],
      meta: { total: 1 },
    });
    const empty = await api()
      .get('/vod')
      .set('Authorization', bearer(userToken))
      .query({ ...query, search: '%_' })
      .expect(200);
    expect(empty.body).toEqual({
      data: [],
      meta: { page: 1, limit: 1, total: 0, totalPages: 0 },
    });
    const beyondLastPage = await api()
      .get('/vod')
      .set('Authorization', bearer(userToken))
      .query({ categoryId, search: 'BÓNG', page: 2_147_483_647, limit: 100 })
      .expect(200);
    expect(beyondLastPage.body.data).toEqual([]);
  });

  it('phân quyền đọc danh sách, đọc chi tiết và ghi dữ liệu', async () => {
    await api().get('/vod').expect(401, {
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Unauthorized',
    });
    await api()
      .get('/vod?status=DRAFT')
      .set('Authorization', bearer(userToken))
      .expect(403);
    await api()
      .get(`/vod/${draftId}`)
      .set('Authorization', bearer(userToken))
      .expect(404);
    await api()
      .get(`/vod/${draftId}`)
      .set('Authorization', bearer(adminToken))
      .expect(200);
    const result = await api()
      .get(`/vod/${publishedId}`)
      .set('Authorization', bearer(userToken))
      .expect(200);
    expect(result.body).toMatchObject({
      data: { id: publishedId, viewCount: '9007199254740993' },
    });
    const auth = bearer(userToken);
    await api()
      .post('/vod')
      .set('Authorization', auth)
      .send(payload('forbidden'))
      .expect(403);
    await api()
      .patch(`/vod/${draftId}`)
      .set('Authorization', auth)
      .send({ title: 'Blocked' })
      .expect(403);
    await api()
      .delete(`/vod/${draftId}`)
      .set('Authorization', auth)
      .expect(403);
  });

  it('tạo, sửa và lưu trữ VOD mà vẫn giữ liên kết Watchlist', async () => {
    const auth = bearer(adminToken);
    const created = await api()
      .post('/vod')
      .set('Authorization', auth)
      .send(payload('created'))
      .expect(201);
    expect(created.body).toMatchObject({
      data: { authorId: adminId, status: 'DRAFT', viewCount: '0' },
    });
    const id = created.body.data.id as string;
    const updated = await api()
      .patch(`/vod/${id}`)
      .set('Authorization', auth)
      .send({
        title: 'Lịch thi đấu',
        status: 'PUBLISHED',
        publishedAt: '2026-04-01T10:00:00+07:00',
      })
      .expect(200);
    expect(updated.body).toMatchObject({
      data: {
        id,
        title: 'Lịch thi đấu',
        status: 'PUBLISHED',
        publishedAt: '2026-04-01T03:00:00.000Z',
      },
    });
    await prisma.watchlist.create({ data: { userId, vodId: id } });

    await api().delete(`/vod/${id}`).set('Authorization', auth).expect(204, '');
    const archived = await prisma.vodContent.findUniqueOrThrow({
      where: { id },
    });
    expect(archived.status).toBe('ARCHIVED');
    expect(await prisma.watchlist.count({ where: { userId, vodId: id } })).toBe(
      1,
    );
    await api().delete(`/vod/${id}`).set('Authorization', auth).expect(204, '');
    const repeat = await prisma.vodContent.findUniqueOrThrow({ where: { id } });
    expect(repeat.updatedAt).toEqual(archived.updatedAt);
    await api()
      .get(`/vod/${id}`)
      .set('Authorization', bearer(userToken))
      .expect(404);
  });

  it('trả lỗi có cấu trúc cho UUID, phân trang, bộ lọc và body sai', async () => {
    const auth = bearer(adminToken);
    await api().get('/vod/not-a-uuid').set('Authorization', auth).expect(400);
    for (const query of [
      'page=0',
      'limit=101',
      'categoryId=abc',
      'status=UNKNOWN',
      'extra=1',
      'limit=1&limit=2',
    ]) {
      const result = await api()
        .get(`/vod?${query}`)
        .set('Authorization', auth)
        .expect(400);
      expect(result.body).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: expect.any(Array),
      });
    }
    await api()
      .post('/vod')
      .set('Authorization', auth)
      .send({ ...payload('mass-assignment'), viewCount: 9 })
      .expect(400);
    await api()
      .patch(`/vod/${draftId}`)
      .set('Authorization', auth)
      .send({ title: null })
      .expect(400);
    await api()
      .patch(`/vod/${draftId}`)
      .set('Authorization', auth)
      .send({ publishedAt: '2026-01-01T10Z' })
      .expect(400);
    await api()
      .patch(`/vod/${draftId}`)
      .set('Authorization', auth)
      .send([])
      .expect(400);
  });

  it('giữ mã HTTP khi Prisma báo xung đột, khóa ngoại hoặc bản ghi không tồn tại', async () => {
    const auth = bearer(adminToken);
    const duplicate = await api()
      .post('/vod')
      .set('Authorization', auth)
      .send(payload('published'))
      .expect(409);
    expect(duplicate.body).toEqual({
      statusCode: 409,
      code: 'CONFLICT',
      message: 'VOD slug already exists',
    });
    await api()
      .post('/vod')
      .set('Authorization', auth)
      .send({ ...payload('bad-category'), categoryId: 2_147_483_647 })
      .expect(400);
    await api()
      .patch(`/vod/${draftId}`)
      .set('Authorization', auth)
      .send({ slug: payload('published').slug })
      .expect(409);
    const missing = randomUUID();
    await api().get(`/vod/${missing}`).set('Authorization', auth).expect(404);
    await api()
      .patch(`/vod/${missing}`)
      .set('Authorization', auth)
      .send({ title: 'Missing' })
      .expect(404);
    await api()
      .delete(`/vod/${missing}`)
      .set('Authorization', auth)
      .expect(404);
  });

  it('giữ phản hồi thành công của auth và chuẩn hóa lỗi ngoài VOD', async () => {
    await api()
      .get('/auth/me')
      .set('Authorization', bearer(userToken))
      .expect(200, {
        id: userId,
        email: `user-${suffix}@example.com`,
        fullName: 'Viewer',
        role: 'USER',
      });
    await api()
      .post('/auth/login')
      .send({ email: 'bad' })
      .expect(400)
      .expect(({ body }) => {
        expect(body.code).toBe('VALIDATION_ERROR');
      });
    const refreshToken = jwt.sign(
      { sub: userId, type: 'refresh' },
      { secret: refreshSecret },
    );
    const { createHash } = await import('node:crypto');
    await prisma.user.update({
      where: { id: userId },
      data: {
        refreshTokenHash: createHash('sha256')
          .update(refreshToken)
          .digest('hex'),
      },
    });
    await api().post('/auth/logout').send({ refreshToken }).expect(204, '');
  });
});
