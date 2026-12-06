import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type { CreateCategoryDto } from './dto/create-category.dto.js';
import type { QueryCategoryDto } from './dto/query-category.dto.js';
import type { UpdateCategoryDto } from './dto/update-category.dto.js';

const categoryFields = {
  id: true,
  name: true,
  slug: true,
  createdAt: true,
} satisfies Prisma.CategorySelect;

@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateCategoryDto) {
    try {
      return await this.prisma.category.create({
        data,
        select: categoryFields,
      });
    } catch (error) {
      throwCategoryWriteError(error);
    }
  }

  async list({ page, limit, search }: QueryCategoryDto) {
    const where: Prisma.CategoryWhereInput = {};
    if (search !== undefined) {
      // Tìm chuỗi đã nhập và thoát các ký tự đại diện của LIKE.
      const match = {
        contains: search.trim().replace(/[\\%_]/g, '\\$&'),
        mode: Prisma.QueryMode.insensitive,
      };
      where.OR = [{ name: match }, { slug: match }];
    }

    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.category.findMany({
          where,
          select: categoryFields,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
        }),
        this.prisma.category.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      select: categoryFields,
    });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async update(id: number, data: UpdateCategoryDto) {
    try {
      return await this.prisma.category.update({
        where: { id },
        data,
        select: categoryFields,
      });
    } catch (error) {
      throwCategoryWriteError(error);
    }
  }

  async remove(id: number): Promise<void> {
    try {
      // Khóa ngoại ON DELETE RESTRICT chặn xóa khi danh mục vẫn còn VOD.
      await this.prisma.category.delete({
        where: { id },
        select: { id: true },
      });
    } catch (error) {
      throwCategoryWriteError(error);
    }
  }
}

function throwCategoryWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002':
        throw new ConflictException('Category slug already exists');
      case 'P2003':
        throw new ConflictException('Category still has VOD content');
      case 'P2025':
        throw new NotFoundException('Category not found');
    }
  }
  throw error;
}
