import { Module } from '@nestjs/common';
import { CatalogCacheModule } from '../../infrastructure/cache/catalog-cache.module.js';
import { VodController } from './vod.controller.js';
import { VodService } from './vod.service.js';

@Module({
  imports: [CatalogCacheModule],
  controllers: [VodController],
  providers: [VodService],
})
export class VodModule {}
