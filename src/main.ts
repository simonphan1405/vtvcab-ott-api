import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { setupSwagger } from './swagger.js';
import { configureHttpSecurity } from './infrastructure/security/http-security.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableShutdownHooks();
  configureHttpSecurity(app);
  setupSwagger(app, app.get(ConfigService).get<string>('APP_ENV'));

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
