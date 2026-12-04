import { Module } from '@nestjs/common';
import { VodController } from './vod.controller.js';
import { VodService } from './vod.service.js';

@Module({ controllers: [VodController], providers: [VodService] })
export class VodModule {}
