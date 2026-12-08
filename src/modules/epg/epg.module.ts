import { Module } from '@nestjs/common';
import { CatalogCacheModule } from '../../infrastructure/cache/catalog-cache.module.js';
import { EpgController } from './epg.controller.js';
import { EpgService } from './epg.service.js';

@Module({
  imports: [CatalogCacheModule],
  controllers: [EpgController],
  providers: [EpgService],
})
export class EpgModule {}
