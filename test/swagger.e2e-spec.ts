import type { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { AuthTokenConfig } from '../src/modules/auth/auth-token-config.js';
import { setupSwagger } from '../src/swagger.js';

describe('Swagger (e2e)', () => {
  let app: INestApplication<App>;

  async function startApp(environment?: string) {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(AuthTokenConfig)
      .useValue({ accessSecret: 'test-access-secret-only' })
      .compile();

    app = module.createNestApplication();
    setupSwagger(app, environment);
    await app.init();
    return request(app.getHttpServer());
  }

  afterEach(async () => {
    await app?.close();
  });

  it.each(['local', 'dev'])(
    'phục vụ Swagger trong môi trường %s',
    async (env) => {
      const http = await startApp(env);

      await http
        .get('/docs')
        .expect(200)
        .expect(/Swagger UI/);
      await http.get('/docs-json').expect(200).expect('Content-Type', /json/);
      await http.get('/docs-yaml').expect(404);
    },
  );

  it.each(['staging', 'production', 'unknown', undefined])(
    'tắt Swagger khi APP_ENV là %s',
    async (env) => {
      const http = await startApp(env);

      await http.get('/docs').expect(404);
      await http.get('/docs-json').expect(404);
      await http.get('/docs/swagger-ui-bundle.js').expect(404);
    },
  );

  it('mô tả xác thực, dữ liệu và quyền truy cập cho Auth và VOD', async () => {
    const http = await startApp('local');
    const response = await http.get('/docs-json').expect(200);
    const spec = response.body as OpenAPIObject;
    const { paths, components } = spec;

    expect(components?.securitySchemes?.bearer).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
    expect(paths['/auth/login'].post?.security).toBeUndefined();
    expect(paths['/auth/refresh'].post?.security).toBeUndefined();
    expect(paths['/auth/me'].get?.security).toEqual([{ bearer: [] }]);
    expect(paths['/auth/logout'].post?.responses['204']).not.toHaveProperty(
      'content',
    );
    expect(paths['/auth/register'].post?.responses['409']).toHaveProperty(
      'content',
    );
    expect(components?.schemas?.RegisterDto).toMatchObject({
      required: expect.arrayContaining(['email', 'password', 'fullName']),
    });

    expect(paths['/vod'].get?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'page',
          required: false,
          schema: expect.objectContaining({ default: 1 }),
        }),
        expect.objectContaining({
          name: 'limit',
          required: false,
          schema: expect.objectContaining({ default: 20 }),
        }),
        expect.objectContaining({
          name: 'status',
          description: expect.stringContaining('ADMIN'),
        }),
      ]),
    );
    expect(paths['/vod'].get?.security).toEqual([{ bearer: [] }]);
    expect(paths['/vod'].post?.responses['403']).toHaveProperty('content');
    expect(paths['/vod/{id}'].patch?.description).toContain('ADMIN');
    expect(paths['/vod/{id}'].delete?.responses['204']).not.toHaveProperty(
      'content',
    );
    expect(components?.schemas?.VodResponseDto).toMatchObject({
      properties: {
        viewCount: { type: 'string' },
        description: { type: 'string', nullable: true },
      },
    });
    expect(components?.schemas?.UpdateVodDto).not.toHaveProperty('required');
  });

  it('mô tả lọc, quyền và hành vi xóa kênh', async () => {
    const http = await startApp('local');
    const response = await http.get('/docs-json').expect(200);
    const { paths, components } = response.body as OpenAPIObject;

    expect(paths['/channels'].get?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'search', required: false }),
        expect.objectContaining({
          name: 'isLive',
          schema: expect.objectContaining({ type: 'boolean' }),
          description: expect.stringContaining('ADMIN'),
        }),
      ]),
    );
    expect(paths['/channels'].post?.security).toEqual([{ bearer: [] }]);
    expect(paths['/channels'].post?.responses['409']).toHaveProperty('content');
    expect(paths['/channels/{id}'].patch?.responses['403']).toHaveProperty(
      'content',
    );
    expect(paths['/channels/{id}'].delete?.description).toContain('EPG');
    expect(paths['/channels/{id}'].delete?.responses['204']).not.toHaveProperty(
      'content',
    );
    expect(components?.schemas?.CreateChannelDto).toMatchObject({
      required: ['code', 'name', 'streamUrl'],
    });
    expect(components?.schemas?.UpdateChannelDto).not.toHaveProperty(
      'required',
    );
  });

  it('mô tả CRUD danh mục', async () => {
    const http = await startApp('local');
    const response = await http.get('/docs-json').expect(200);
    const { paths } = response.body as OpenAPIObject;

    expect(paths['/categories'].post?.responses['403']).toHaveProperty(
      'content',
    );
    expect(paths['/categories/{id}'].delete?.responses['409']).toHaveProperty(
      'content',
    );
    expect(paths['/categories/{id}'].get?.parameters).toEqual([
      expect.objectContaining({
        name: 'id',
        in: 'path',
        schema: expect.objectContaining({ type: 'integer' }),
      }),
    ]);
  });

  it('mô tả CRUD người dùng và hồ sơ cá nhân', async () => {
    const http = await startApp('local');
    const response = await http.get('/docs-json').expect(200);
    const { paths, components } = response.body as OpenAPIObject;

    // Route /users/me phải tồn tại riêng, không bị nuốt bởi /users/{id}.
    expect(Object.keys(paths['/users/me'])).toEqual(
      expect.arrayContaining(['get', 'patch']),
    );
    expect(
      paths['/users/me/password'].put?.responses['204'],
    ).not.toHaveProperty('content');
    expect(paths['/users'].get?.responses['403']).toHaveProperty('content');
    expect(paths['/users/{id}'].delete?.description).toContain('ADMIN');
    expect(components?.schemas?.UserResponseDto).not.toHaveProperty(
      'properties.passwordHash',
    );
    // Người dùng chỉ được tự sửa họ tên, không được tự đổi email hoặc quyền.
    const profile = components?.schemas?.UpdateProfileDto as
      | { properties?: object }
      | undefined;
    expect(Object.keys(profile?.properties ?? {})).toEqual(['fullName']);
  });

  it('mô tả danh sách xem', async () => {
    const http = await startApp('local');
    const response = await http.get('/docs-json').expect(200);
    const { paths, components } = response.body as OpenAPIObject;

    expect(paths['/watchlist'].post?.responses['409']).toHaveProperty(
      'content',
    );
    expect(
      paths['/watchlist/{vodId}'].delete?.responses['204'],
    ).not.toHaveProperty('content');
    expect(components?.schemas?.AddWatchlistDto).toMatchObject({
      required: ['vodId'],
    });
  });
});
