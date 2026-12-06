import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { CatalogCacheService } from '../../infrastructure/cache/catalog-cache.service.js';
import type { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { UserService } from './user.service.js';

// Giả lập bcrypt để test nhanh và kết quả xác định.
vi.mock('bcrypt', () => ({
  default: {
    hash: vi.fn((value: string) => Promise.resolve(`hashed:${value}`)),
    compare: vi.fn((value: string, hash: string) =>
      Promise.resolve(hash === `hashed:${value}`),
    ),
  },
}));

const ADMIN_ID = '00000000-0000-4000-8000-000000000001';
const OTHER_ID = '00000000-0000-4000-8000-000000000002';

function setup() {
  const user = {
    create: vi.fn(),
    update: vi.fn().mockResolvedValue({ id: OTHER_ID }),
    delete: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  };
  const invalidate = vi.fn().mockResolvedValue(undefined);
  const service = new UserService(
    { user } as unknown as PrismaService,
    { invalidate } as unknown as CatalogCacheService,
  );
  return { service, user, invalidate };
}

const knownError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('test', {
    code,
    clientVersion: 'test',
  });

describe('UserService', () => {
  describe('update', () => {
    it.each([
      ['tự hạ quyền', { role: UserRole.USER }],
      ['tự khóa tài khoản', { isActive: false }],
    ])('không cho ADMIN %s', async (_, dto) => {
      const { service, user } = setup();
      await expect(service.update(ADMIN_ID, dto, ADMIN_ID)).rejects.toThrow(
        ForbiddenException,
      );
      expect(user.update).not.toHaveBeenCalled();
    });

    it('cho ADMIN tự đổi họ tên mà không thu hồi refresh token', async () => {
      const { service, user } = setup();
      await service.update(ADMIN_ID, { fullName: 'Tên mới' }, ADMIN_ID);
      expect(user.update.mock.calls[0][0].data).toEqual({
        fullName: 'Tên mới',
      });
    });

    it('hash mật khẩu mới và thu hồi refresh token khi ADMIN đặt lại', async () => {
      const { service, user } = setup();
      await service.update(OTHER_ID, { password: 'NewPass@123' }, ADMIN_ID);
      expect(user.update.mock.calls[0][0].data).toEqual({
        passwordHash: 'hashed:NewPass@123',
        refreshTokenHash: null,
      });
    });

    it.each([
      ['đổi quyền', { role: UserRole.ADMIN }],
      ['khóa tài khoản', { isActive: false }],
    ])('thu hồi refresh token khi %s', async (_, dto) => {
      const { service, user } = setup();
      await service.update(OTHER_ID, dto, ADMIN_ID);
      expect(user.update.mock.calls[0][0].data).toMatchObject({
        ...dto,
        refreshTokenHash: null,
      });
    });

    it('không trả về hash mật khẩu', async () => {
      const { service, user } = setup();
      await service.update(OTHER_ID, { fullName: 'A' }, ADMIN_ID);
      expect(user.update.mock.calls[0][0].select).not.toHaveProperty(
        'passwordHash',
      );
    });

    it('trả 409 khi email đã được dùng', async () => {
      const { service, user } = setup();
      user.update.mockRejectedValue(knownError('P2002'));
      await expect(
        service.update(OTHER_ID, { email: 'a@example.com' }, ADMIN_ID),
      ).rejects.toThrow(ConflictException);
    });
  });

  it('không cho ADMIN tự xóa mình', async () => {
    const { service, user } = setup();
    await expect(service.remove(ADMIN_ID, ADMIN_ID)).rejects.toThrow(
      ForbiddenException,
    );
    expect(user.delete).not.toHaveBeenCalled();
  });

  it('vô hiệu hóa cache VOD khi xóa tác giả', async () => {
    const { service, user, invalidate } = setup();
    user.delete.mockResolvedValue({ id: OTHER_ID });
    await service.remove(OTHER_ID, ADMIN_ID);
    expect(invalidate).toHaveBeenCalledExactlyOnceWith('vod');
  });

  describe('changePassword', () => {
    const dto = { currentPassword: 'Old@1234', newPassword: 'New@1234' };

    it('từ chối khi mật khẩu hiện tại sai', async () => {
      const { service, user } = setup();
      user.findUnique.mockResolvedValue({ passwordHash: 'hashed:other' });
      await expect(service.changePassword(OTHER_ID, dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(user.updateMany).not.toHaveBeenCalled();
    });

    it('chỉ ghi khi hash cũ chưa đổi và thu hồi refresh token', async () => {
      const { service, user } = setup();
      user.findUnique.mockResolvedValue({ passwordHash: 'hashed:Old@1234' });
      user.updateMany.mockResolvedValue({ count: 1 });
      await service.changePassword(OTHER_ID, dto);
      expect(user.updateMany).toHaveBeenCalledWith({
        where: { id: OTHER_ID, passwordHash: 'hashed:Old@1234' },
        data: { passwordHash: 'hashed:New@1234', refreshTokenHash: null },
      });
    });

    it('trả 409 khi yêu cầu khác đã đổi mật khẩu trước', async () => {
      const { service, user } = setup();
      user.findUnique.mockResolvedValue({ passwordHash: 'hashed:Old@1234' });
      user.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.changePassword(OTHER_ID, dto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  it('dùng đúng chi phí bcrypt khi tạo người dùng', async () => {
    const { service, user } = setup();
    await service.create({
      email: 'a@example.com',
      password: 'Pass@1234',
      fullName: 'A',
    });
    expect(bcrypt.hash).toHaveBeenCalledWith('Pass@1234', 12);
    expect(user.create.mock.calls[0][0].data).not.toHaveProperty('password');
  });
});
