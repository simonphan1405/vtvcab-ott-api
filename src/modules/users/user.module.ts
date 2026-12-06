import { Module } from '@nestjs/common';
import { CatalogCacheModule } from '../../infrastructure/cache/catalog-cache.module.js';
import { UserController } from './user.controller.js';
import { UserService } from './user.service.js';

@Module({
  imports: [CatalogCacheModule],
  controllers: [UserController],
  providers: [UserService],
})
export class UserModule {}
