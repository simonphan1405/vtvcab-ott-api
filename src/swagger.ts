import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AuthModule } from './modules/auth/auth.module.js';
import { CategoryModule } from './modules/categories/category.module.js';
import { ChannelModule } from './modules/channels/channel.module.js';
import { EpgModule } from './modules/epg/epg.module.js';
import { UserModule } from './modules/users/user.module.js';
import { VodModule } from './modules/vod/vod.module.js';
import { WatchlistModule } from './modules/watchlist/watchlist.module.js';

export function setupSwagger(
  app: INestApplication,
  environment?: string,
): void {
  if (environment !== 'local' && environment !== 'dev') return;

  const config = new DocumentBuilder()
    .setTitle('VTVcab OTT API')
    .setDescription(
      'Xác thực, người dùng, danh mục, VOD, kênh, lịch phát sóng và danh sách xem.',
    )
    .addBearerAuth()
    .build();

  SwaggerModule.setup(
    'docs',
    app,
    () =>
      SwaggerModule.createDocument(app, config, {
        include: [
          AuthModule,
          UserModule,
          CategoryModule,
          VodModule,
          ChannelModule,
          EpgModule,
          WatchlistModule,
        ],
      }),
    { raw: ['json'] },
  );
}
