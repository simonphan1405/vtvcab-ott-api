import { Module } from '@nestjs/common';
import { CatalogCacheModule } from '../../infrastructure/cache/catalog-cache.module.js';
import { ChannelController } from './channel.controller.js';
import { ChannelService } from './channel.service.js';

@Module({
  imports: [CatalogCacheModule],
  controllers: [ChannelController],
  providers: [ChannelService],
})
export class ChannelModule {}
