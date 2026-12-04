import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { AuthTokenConfig } from './auth-token-config.js';

@Injectable()
export class AccessTokenStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: AuthTokenConfig,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.accessSecret,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: {
    sub?: unknown;
    type?: unknown;
  }): Promise<AuthUser> {
    if (payload.type !== 'access' || typeof payload.sub !== 'string') {
      throw new UnauthorizedException();
    }
    // Đọc lại tài khoản để quyền và trạng thái hiện tại có hiệu lực trên từng yêu cầu.
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        role: true,
        email: true,
        fullName: true,
        isActive: true,
      },
    });
    if (!user?.isActive) throw new UnauthorizedException();
    const { id, role, email, fullName } = user;
    return { id, role, email, fullName };
  }
}
