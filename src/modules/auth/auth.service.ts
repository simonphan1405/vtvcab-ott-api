import { createHash, randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { AuthTokenConfig } from './auth-token-config.js';
import type { LoginDto, RegisterDto } from './auth.dto.js';

const BCRYPT_ROUNDS = 12;
const DUMMY_PASSWORD_HASH =
  '$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';
const publicUserFields = {
  id: true,
  email: true,
  fullName: true,
  role: true,
} as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: AuthTokenConfig,
  ) {}

  async register({ email, password, fullName }: RegisterDto) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      return await this.prisma.user.create({
        data: { email, fullName, passwordHash, role: UserRole.USER },
        select: publicUserFields,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async login({ email, password }: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const matches = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!matches || !user?.isActive)
      throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.issueTokens(user.id);
    const updated = await this.prisma.user.updateMany({
      where: { id: user.id, isActive: true, passwordHash: user.passwordHash },
      data: { refreshTokenHash: digest(tokens.refreshToken) },
    });
    if (updated.count !== 1)
      throw new UnauthorizedException('Invalid credentials');
    return tokens;
  }

  async refresh(refreshToken: string) {
    const id = await this.verifyRefreshToken(refreshToken);
    const tokens = await this.issueTokens(id);
    await this.replaceRefreshToken(
      id,
      refreshToken,
      digest(tokens.refreshToken),
    );
    return tokens;
  }

  async logout(refreshToken: string): Promise<void> {
    const id = await this.verifyRefreshToken(refreshToken);
    await this.replaceRefreshToken(id, refreshToken, null);
  }

  private async replaceRefreshToken(
    id: string,
    currentToken: string,
    replacement: string | null,
  ) {
    const updated = await this.prisma.user.updateMany({
      where: { id, isActive: true, refreshTokenHash: digest(currentToken) },
      data: { refreshTokenHash: replacement },
    });
    if (updated.count !== 1)
      throw new UnauthorizedException('Invalid refresh token');
  }

  private async verifyRefreshToken(token: string): Promise<string> {
    try {
      const payload = await this.jwt.verifyAsync<{
        sub?: unknown;
        type?: unknown;
      }>(token, {
        secret: this.config.refreshSecret,
        algorithms: ['HS256'],
      });
      if (payload.type === 'refresh' && typeof payload.sub === 'string') {
        return payload.sub;
      }
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    throw new UnauthorizedException('Invalid refresh token');
  }

  private async issueTokens(id: string) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(
        { sub: id, type: 'access' },
        {
          secret: this.config.accessSecret,
          algorithm: 'HS256',
          expiresIn: this.config.accessTtl,
        },
      ),
      this.jwt.signAsync(
        { sub: id, type: 'refresh', jti: randomUUID() },
        {
          secret: this.config.refreshSecret,
          algorithm: 'HS256',
          expiresIn: this.config.refreshTtl,
        },
      ),
    ]);
    return { accessToken, refreshToken };
  }
}

function digest(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
