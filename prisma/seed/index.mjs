/**
 * Seed dữ liệu mẫu cho toàn bộ tài nguyên: người dùng, danh mục, kênh, VOD, lịch EPG và danh sách xem.
 *
 * Chạy: `npm run db:seed` (hoặc `npx prisma db seed`, hay tự động sau `npx prisma migrate reset`).
 *
 * Nguyên tắc:
 * - Idempotent: mỗi bảng dùng khóa tự nhiên (email, slug, code, khóa chính ghép) với
 *   createMany + skipDuplicates. Chạy lại chỉ thêm phần còn thiếu, không ghi đè dữ liệu đã sửa.
 * - Nguyên tử: mọi thao tác ghi chạy trong một giao dịch, lỗi ở bất kỳ bước nào sẽ hoàn tác toàn bộ.
 * - An toàn: từ chối chạy khi APP_ENV hoặc NODE_ENV không phải môi trường phát triển.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { seedCategories } from './categories.mjs';
import { seedChannels } from './channels.mjs';
import { seedEpg } from './epg.mjs';
import { seedUsers, USERS } from './users.mjs';
import { seedVod, seedVodCatalog } from './vod.mjs';
import { seedWatchlists } from './watchlist.mjs';

const ALLOWED_ENVS = new Set(['local', 'dev', 'development', 'test']);
// Mật khẩu mặc định chỉ dành cho máy phát triển. Đặt SEED_USER_PASSWORD để đổi.
const DEFAULT_PASSWORD = 'Password@123';
// Trùng với BCRYPT_ROUNDS trong src/modules/auth/auth.service.ts.
const BCRYPT_ROUNDS = 12;

function assertSafeEnvironment() {
  for (const key of ['APP_ENV', 'NODE_ENV']) {
    const value = process.env[key];
    if (value !== undefined && !ALLOWED_ENVS.has(value)) {
      throw new Error(
        `Từ chối seed khi ${key}=${value}. Chỉ chạy với: ${[...ALLOWED_ENVS].join(', ')}.`,
      );
    }
  }
}

function seedPassword() {
  const password = process.env.SEED_USER_PASSWORD ?? DEFAULT_PASSWORD;
  // Cùng giới hạn với RegisterDto: ít nhất 8 ký tự, tối đa 72 byte cho bcrypt.
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    throw new Error(
      'SEED_USER_PASSWORD phải có 8 ký tự trở lên và tối đa 72 byte.',
    );
  }
  return password;
}

async function main(prisma) {
  assertSafeEnvironment();
  if (process.argv.includes('--vod-only')) {
    const result = await prisma.$transaction(
      async (tx) => {
        const { ids } = await seedCategories(tx);
        const admin = await tx.user.findUnique({
          where: { email: USERS.find((user) => user.key === 'admin').email },
          select: { id: true },
        });
        return seedVodCatalog(tx, ids, admin?.id);
      },
      { timeout: 120_000 },
    );
    console.log(
      `Đã thêm ${result.inserted} VOD. Có ${result.seeded} VOD mẫu trong tổng số ${result.total} VOD.`,
    );
    return;
  }

  const password = seedPassword();
  // Hash trước khi mở giao dịch để bcrypt không giữ kết nối lâu.
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const counts = await prisma.$transaction(
    async (tx) => {
      const users = await seedUsers(tx, passwordHash);
      const categories = await seedCategories(tx);
      const channels = await seedChannels(tx);
      const vod = await seedVod(tx, categories.ids, users.ids.admin);
      const epg = await seedEpg(tx, channels.channels, users.ids.admin);
      const watchlists = await seedWatchlists(tx, users.ids, vod.ids);
      return {
        users: users.count,
        categories: categories.count,
        channels: channels.count,
        vodContents: vod.count,
        epgSchedules: epg.count,
        watchlists: watchlists.count,
      };
    },
    { timeout: 60_000 },
  );

  console.log('Đã thêm bản ghi mới (bản ghi đã có được giữ nguyên):');
  console.table(counts);
  if (counts.users > 0) {
    console.log(
      `Tài khoản mẫu mới dùng mật khẩu ${process.env.SEED_USER_PASSWORD ? 'trong SEED_USER_PASSWORD' : DEFAULT_PASSWORD}. ` +
        'ADMIN: seed.admin@example.com, USER: seed.an@example.com.',
    );
  }
}

const prisma = new PrismaClient();
try {
  await main(prisma);
} catch (error) {
  console.error('Không thể tạo dữ liệu mẫu.', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
