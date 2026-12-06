import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { CategoryService } from './category.service.js';
import { CategoryIdParamDto } from './dto/category-id-param.dto.js';

const knownError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('test', {
    code,
    clientVersion: 'test',
  });

function setup() {
  const category = { delete: vi.fn(), update: vi.fn(), create: vi.fn() };
  const service = new CategoryService({ category } as unknown as PrismaService);
  return { service, category };
}

describe('CategoryService', () => {
  it.each([
    ['P2003', 'danh mục còn VOD', ConflictException],
    ['P2025', 'danh mục không tồn tại', NotFoundException],
  ])('chuyển lỗi %s khi xóa (%s)', async (code, _, expected) => {
    const { service, category } = setup();
    category.delete.mockRejectedValue(knownError(code));
    await expect(service.remove(1)).rejects.toThrow(expected);
  });

  it('trả 409 khi slug bị trùng', async () => {
    const { service, category } = setup();
    category.create.mockRejectedValue(knownError('P2002'));
    await expect(
      service.create({ name: 'Thể thao', slug: 'the-thao' }),
    ).rejects.toThrow(ConflictException);
  });
});

describe('CategoryIdParamDto', () => {
  const check = (id: string) =>
    validate(plainToInstance(CategoryIdParamDto, { id }));

  it('chuyển id dạng chuỗi số thành số nguyên', async () => {
    expect(plainToInstance(CategoryIdParamDto, { id: '42' }).id).toBe(42);
    expect(await check('42')).toHaveLength(0);
  });

  it.each(['0', '-1', 'abc', '1.5', '2147483648'])(
    'từ chối id %s ngoài khoảng INTEGER',
    async (id) => {
      expect(await check(id)).not.toHaveLength(0);
    },
  );
});
