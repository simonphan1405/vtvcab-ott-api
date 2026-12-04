import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AuthModule } from './modules/auth/auth.module.js';
import { VodModule } from './modules/vod/vod.module.js';

export function setupSwagger(
  app: INestApplication,
  environment?: string,
): void {
  if (environment !== 'local' && environment !== 'dev') return;

  const config = new DocumentBuilder()
    .setTitle('VTVcab OTT API')
    .setDescription('Xác thực người dùng và quản lý video theo yêu cầu.')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(
    'docs',
    app,
    () =>
      SwaggerModule.createDocument(app, config, {
        include: [AuthModule, VodModule],
      }),
    { raw: ['json'] },
  );
}
