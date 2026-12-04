import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AccessTokenStrategy } from './access-token.strategy.js';
import { AuthTokenConfig } from './auth-token-config.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

// AuthService truyền khóa riêng cho từng loại token khi gọi JwtService.
@Module({
  imports: [PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthTokenConfig, AuthService, AccessTokenStrategy],
})
export class AuthModule {}
