import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';

function csv(value?: string): string[] {
  return (
    value
      ?.split(',')
      .map((item) => item.trim())
      .filter(Boolean) ?? []
  );
}

export function configureHttpSecurity(app: NestExpressApplication): void {
  const config = app.get(ConfigService);
  const origins = csv(config.get<string>('CORS_ORIGINS')).map((value) => {
    if (!/^https?:\/\/[^/?#@*\\\s]+\/?$/i.test(value)) {
      throw new Error('CORS_ORIGINS phải chứa các origin HTTP(S) hợp lệ');
    }
    return new URL(value).origin;
  });
  const proxies = csv(config.get<string>('TRUST_PROXY_CIDRS'));
  app.set('trust proxy', proxies.length ? proxies : false);
  const local = ['local', 'dev'].includes(config.get<string>('APP_ENV') ?? '');
  app.use(helmet());
  if (local) {
    // Cho phép Swagger tải tài nguyên cùng origin qua HTTP ở máy phát triển.
    app.use(
      '/docs',
      helmet.contentSecurityPolicy({
        directives: { upgradeInsecureRequests: null },
      }),
    );
  }
  app.enableCors({
    origin: origins,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['Retry-After'],
    credentials: false,
  });
}
