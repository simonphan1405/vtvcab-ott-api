import { Module } from '@nestjs/common';
import { CatalogCacheModule } from '../../infrastructure/cache/catalog-cache.module.js';
import { CategoryController } from './category.controller.js';
import { CategoryService } from './category.service.js';

@Module({
  imports: [CatalogCacheModule],
  controllers: [CategoryController],
  providers: [CategoryService],
})
export class CategoryModule {}
