import { createHash } from 'node:crypto';
import { beforeEach, expect, it, jest } from '@jest/globals';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { PrismaService } from '../../src/infrastructure/database/prisma.service.js';
import { AuthService } from '../../src/modules/auth/auth.service.js';
import { AuthTokenConfig } from '../../src/modules/auth/auth-token-config.js';

const credentials = {
  email: 'viewer@example.com',
  password: 'correct-password',
};
const account = {
  id: 'viewer',
  passwordHash: bcrypt.hashSync(credentials.password, 4),
  isActive: true,
};
const findUnique = jest.fn<(args: unknown) => Promise<typeof account | null>>();
const updateMany = jest.fn<(args: unknown) => Promise<{ count: number }>>();
const signAsync = jest.fn(
  async ({ type }: { type: string }) => type + '-token',
);
const create = jest.fn<() => Promise<unknown>>();
const verifyAsync = jest.fn(async () => ({ sub: account.id, type: 'refresh' }));
let auth: AuthService;

beforeEach(async () => {
  jest.clearAllMocks();
  findUnique.mockResolvedValue(account);
  updateMany.mockResolvedValue({ count: 1 });
  const module = await Test.createTestingModule({
    providers: [
      AuthService,
      { provide: JwtService, useValue: { signAsync, verifyAsync } },
      { provide: AuthTokenConfig, useValue: {} },
      {
        provide: PrismaService,
        useValue: { user: { create, findUnique, updateMany } },
      },
    ],
  }).compile();
  auth = module.get(AuthService);
});

it('cấp hai token và chỉ lưu hash nếu tài khoản còn hợp lệ', async () => {
  const tokens = await auth.login(credentials);
  expect(tokens).toEqual({
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
  });
  expect(findUnique).toHaveBeenCalledWith({
    where: { email: credentials.email },
  });
  expect(updateMany).toHaveBeenCalledWith({
    where: account,
    data: {
      refreshTokenHash: createHash('sha256')
        .update(tokens.refreshToken)
        .digest('hex'),
    },
  });
});

it.each([
  ['email không tồn tại', null, credentials.password],
  ['mật khẩu sai', account, 'wrong-password'],
  ['tài khoản bị khóa', { ...account, isActive: false }, credentials.password],
] as const)('từ chối khi %s', async (_, row, password) => {
  findUnique.mockResolvedValue(row);
  await expect(auth.login({ ...credentials, password })).rejects.toThrow(
    UnauthorizedException,
  );
  expect(signAsync).not.toHaveBeenCalled();
  expect(updateMany).not.toHaveBeenCalled();
});

it('từ chối nếu tài khoản thay đổi trước khi lưu token', async () => {
  updateMany.mockResolvedValue({ count: 0 });
  await expect(auth.login(credentials)).rejects.toThrow(UnauthorizedException);
});

it('báo xung đột khi ràng buộc email duy nhất từ chối đăng ký', async () => {
  create.mockRejectedValueOnce(
    new Prisma.PrismaClientKnownRequestError('Duplicate email', {
      code: 'P2002',
      clientVersion: Prisma.prismaVersion.client,
    }),
  );
  await expect(
    auth.register({ ...credentials, fullName: 'Viewer' }),
  ).rejects.toThrow(ConflictException);
});

it('chỉ xóa hash của refresh token hiện tại khi đăng xuất', async () => {
  const token = 'current-token';
  await auth.logout(token);
  expect(updateMany).toHaveBeenCalledWith({
    where: {
      id: account.id,
      isActive: true,
      refreshTokenHash: createHash('sha256').update(token).digest('hex'),
    },
    data: { refreshTokenHash: null },
  });
});
