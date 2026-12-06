import { UserRole } from '@prisma/client';

// Tài khoản mẫu dùng tên miền example.com (RFC 2606) để không trùng hộp thư thật.
export const USERS = [
  {
    key: 'admin',
    email: 'seed.admin@example.com',
    fullName: 'Quản trị viên',
    role: UserRole.ADMIN,
  },
  {
    key: 'editor',
    email: 'seed.editor@example.com',
    fullName: 'Biên tập viên',
    role: UserRole.ADMIN,
  },
  {
    key: 'viewerAn',
    email: 'seed.an@example.com',
    fullName: 'Nguyễn Văn An',
    role: UserRole.USER,
  },
  {
    key: 'viewerBinh',
    email: 'seed.binh@example.com',
    fullName: 'Trần Thị Bình',
    role: UserRole.USER,
  },
  {
    key: 'viewerChi',
    email: 'seed.chi@example.com',
    fullName: 'Lê Minh Chi',
    role: UserRole.USER,
  },
  // Tài khoản bị khóa để thử luồng đăng nhập bị từ chối.
  {
    key: 'locked',
    email: 'seed.locked@example.com',
    fullName: 'Tài khoản bị khóa',
    role: UserRole.USER,
    isActive: false,
  },
];

/**
 * Tạo người dùng mẫu với cùng một mật khẩu đã hash.
 * Không ghi đè tài khoản đã có, kể cả khi mật khẩu đã bị đổi.
 * @returns số bản ghi mới và map từ key sang id.
 */
export async function seedUsers(tx, passwordHash) {
  const { count } = await tx.user.createMany({
    data: USERS.map(({ key: _key, ...user }) => ({ ...user, passwordHash })),
    skipDuplicates: true,
  });
  const rows = await tx.user.findMany({
    where: { email: { in: USERS.map((user) => user.email) } },
    select: { id: true, email: true },
  });
  const idByEmail = new Map(rows.map((row) => [row.email, row.id]));
  const ids = Object.fromEntries(
    USERS.map(({ key, email }) => [key, idByEmail.get(email)]),
  );
  return { count, ids };
}
