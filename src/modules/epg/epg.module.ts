import { Module } from '@nestjs/common';
import { EpgController } from './epg.controller.js';
import { EpgService } from './epg.service.js';

@Module({ controllers: [EpgController], providers: [EpgService] })
export class EpgModule {}
