import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import { CatalogCacheService } from '../../infrastructure/cache/catalog-cache.service.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { BCRYPT_ROUNDS } from '../auth/auth.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { CreateUserDto } from './dto/create-user.dto.js';
import type { QueryUserDto } from './dto/query-user.dto.js';
import type { UpdateProfileDto, UpdateUserDto } from './dto/update-user.dto.js';

// Chỉ chọn các cột công khai để không lộ hash mật khẩu hoặc refresh token.
const userFields = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CatalogCacheService,
  ) {}

  async create({ password, ...fields }: CreateUserDto) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      return await this.prisma.user.create({
        data: { ...fields, passwordHash },
        select: userFields,
      });
    } catch (error) {
      throwUserWriteError(error);
    }
  }

  async list({ page, limit, search, role, isActive }: QueryUserDto) {
    const where: Prisma.UserWhereInput = { role, isActive };
    if (search !== undefined) {
      // Tìm chuỗi đã nhập và thoát các ký tự đại diện của LIKE.
      const match = {
        contains: search.trim().replace(/[\\%_]/g, '\\$&'),
        mode: Prisma.QueryMode.insensitive,
      };
      where.OR = [{ email: match }, { fullName: match }];
    }

    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.user.findMany({
          where,
          select: userFields,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
        this.prisma.user.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userFields,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async update(
    id: string,
    { password, ...fields }: UpdateUserDto,
    actorId: string,
  ) {
    // Chặn ADMIN tự hạ quyền hoặc tự khóa mình để hệ thống không mất người quản trị.
    if (
      id === actorId &&
      ((fields.role !== undefined && fields.role !== UserRole.ADMIN) ||
        fields.isActive === false)
    ) {
      throw new ForbiddenException(
        'Administrators cannot demote or deactivate their own account',
      );
    }

    const data: Prisma.UserUpdateInput = { ...fields };
    if (password !== undefined) {
      data.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    }
    // Đổi mật khẩu, quyền hoặc khóa tài khoản đều buộc người dùng đăng nhập lại.
    if (
      password !== undefined ||
      fields.role !== undefined ||
      fields.isActive === false
    ) {
      data.refreshTokenHash = null;
    }

    try {
      return await this.prisma.user.update({
        where: { id },
        data,
        select: userFields,
      });
    } catch (error) {
      throwUserWriteError(error);
    }
  }

  async remove(id: string, actorId: string): Promise<void> {
    if (id === actorId) {
      throw new ForbiddenException(
        'Administrators cannot delete their own account',
      );
    }
    try {
      // Danh sách xem bị xóa theo; VOD và lịch EPG giữ lại với tác giả là null.
      await this.prisma.user.delete({ where: { id }, select: { id: true } });
    } catch (error) {
      throwUserWriteError(error);
    }
    await this.cache.invalidate('vod');
  }

  async updateProfile(id: string, data: UpdateProfileDto) {
    try {
      return await this.prisma.user.update({
        where: { id },
        data,
        select: userFields,
      });
    } catch (error) {
      throwUserWriteError(error);
    }
  }

  async changePassword(
    id: string,
    { currentPassword, newPassword }: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }

    // So khớp hash cũ trong cùng câu lệnh để hai yêu cầu đổi mật khẩu đồng thời không ghi đè nhau.
    const { count } = await this.prisma.user.updateMany({
      where: { id, passwordHash: user.passwordHash },
      data: {
        passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS),
        refreshTokenHash: null,
      },
    });
    if (count !== 1) {
      throw new ConflictException('Password was changed by another request');
    }
  }
}

function throwUserWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002')
      throw new ConflictException('Email already registered');
    if (error.code === 'P2025') throw new NotFoundException('User not found');
  }
  throw error;
}
