import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { setupSwagger } from './swagger.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  setupSwagger(app, app.get(ConfigService).get<string>('APP_ENV'));

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
