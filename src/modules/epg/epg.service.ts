import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type {
  CreateEpgScheduleDto,
  QueryEpgScheduleDto,
  UpdateEpgScheduleDto,
} from './dto/epg-schedule.dto.js';

const scheduleFields = {
  id: true,
  channelId: true,
  programTitle: true,
  description: true,
  startTime: true,
  endTime: true,
  createdById: true,
  createdAt: true,
} satisfies Prisma.EpgScheduleSelect;

@Injectable()
export class EpgService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    { startTime, endTime, ...fields }: CreateEpgScheduleDto,
    createdById: string,
  ) {
    const start = new Date(startTime);
    const end = new Date(endTime);
    assertOrdered(start, end, 'startTime must be before endTime');
    return writeSchedule(() =>
      this.prisma.epgSchedule.create({
        data: { ...fields, startTime: start, endTime: end, createdById },
        select: scheduleFields,
      }),
    );
  }

  async list(
    { from, to, channelId, page, limit }: QueryEpgScheduleDto,
    role: UserRole,
  ) {
    const start = new Date(from);
    const end = new Date(to);
    assertOrdered(start, end, 'from must be before to');
    const where: Prisma.EpgScheduleWhereInput = {
      channelId,
      channel: role === UserRole.ADMIN ? undefined : { isLive: true },
      startTime: { lt: end },
      endTime: { gt: start },
    };
    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.epgSchedule.findMany({
          where,
          select: scheduleFields,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
        }),
        this.prisma.epgSchedule.count({ where }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, role: UserRole) {
    const schedule = await this.prisma.epgSchedule.findUnique({
      where: {
        id,
        channel: role === UserRole.ADMIN ? undefined : { isLive: true },
      },
      select: scheduleFields,
    });
    if (!schedule) throw new NotFoundException('EPG schedule not found');
    return schedule;
  }

  async update(
    id: string,
    { startTime, endTime, ...fields }: UpdateEpgScheduleDto,
  ) {
    // Ràng buộc CHECK kiểm tra cặp giờ sau cập nhật, kể cả khi PATCH chỉ gửi một mốc.
    return writeSchedule(() =>
      this.prisma.epgSchedule.update({
        where: { id },
        data: {
          ...fields,
          startTime: startTime === undefined ? undefined : new Date(startTime),
          endTime: endTime === undefined ? undefined : new Date(endTime),
        },
        select: scheduleFields,
      }),
    );
  }

  async remove(id: string): Promise<void> {
    await writeSchedule(() =>
      this.prisma.epgSchedule.delete({
        where: { id },
        select: { id: true },
      }),
    );
  }
}

function assertOrdered(start: Date, end: Date, message: string) {
  if (!(start < end)) throw new BadRequestException(message);
}

async function writeSchedule<T>(write: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write();
    } catch (error) {
      // Chỉ thử lại khi PostgreSQL đã hủy giao dịch do xung đột ghi hoặc khóa chéo.
      if (attempt === 3 || !isWriteContention(error)) throwWriteError(error);
    }
  }
}

function isWriteContention(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === 'P2034';
  }
  return (
    error instanceof Prisma.PrismaClientUnknownRequestError &&
    /code: "(?:40P01|40001)"/.test(error.message)
  );
}

function throwWriteError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025')
      throw new NotFoundException('EPG schedule not found');
    if (
      error.code === 'P2003' &&
      error.meta?.constraint === 'epg_schedules_channel_id_fkey'
    ) {
      throw new NotFoundException('Channel not found');
    }
  }
  if (
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientUnknownRequestError
  ) {
    if (error.message.includes('epg_schedules_no_overlap')) {
      throw new ConflictException(
        'EPG schedule overlaps another program on this channel',
      );
    }
    if (error.message.includes('epg_schedules_valid_time')) {
      throw new BadRequestException('startTime must be before endTime');
    }
  }
  throw error;
}
