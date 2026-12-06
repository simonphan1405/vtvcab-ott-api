import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CatalogCacheService } from './catalog-cache.service.js';

@Module({
  imports: [ConfigModule],
  providers: [CatalogCacheService],
  exports: [CatalogCacheService],
})
export class CatalogCacheModule {}
