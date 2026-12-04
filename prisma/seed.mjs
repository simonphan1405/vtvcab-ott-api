import { ContentStatus, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const series = [
  {
    category: { slug: 'demo-vod-the-thao', name: 'Thể thao' },
    title: 'Bóng đá cuối tuần',
    durationSeconds: 1560,
  },
  {
    category: { slug: 'demo-vod-phim-tai-lieu', name: 'Phim tài liệu' },
    title: 'Khám phá Việt Nam',
    durationSeconds: 2040,
  },
  {
    category: { slug: 'demo-vod-giai-tri', name: 'Giải trí' },
    title: 'Giai điệu cuối tuần',
    durationSeconds: 1800,
  },
];

async function seedVod() {
  return prisma.$transaction(async (tx) => {
    // Slug riêng giúp chạy lại seed mà vẫn giữ các bản ghi đã được chỉnh sửa.
    await tx.category.createMany({
      data: series.map(({ category }) => category),
      skipDuplicates: true,
    });

    let inserted = 0;
    for (const { category, title, durationSeconds } of series) {
      const { id: categoryId } = await tx.category.findUniqueOrThrow({
        where: { slug: category.slug },
        select: { id: true },
      });
      const published = Array.from({ length: 8 }, (_, index) => ({
        slug: `${category.slug}-tap-${index + 1}`,
        title: `${title} - Tập ${index + 1}`,
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date(Date.UTC(2026, 0, index + 1)),
        viewCount: BigInt((index + 1) * 125),
      }));
      const { count } = await tx.vodContent.createMany({
        data: [
          ...published,
          {
            slug: `${category.slug}-ban-nhap`,
            title: `${title} - Bản nháp`,
            status: ContentStatus.DRAFT,
            publishedAt: null,
            viewCount: 0n,
          },
          {
            slug: `${category.slug}-luu-tru`,
            title: `${title} - Tập lưu trữ`,
            status: ContentStatus.ARCHIVED,
            publishedAt: new Date('2025-12-31T00:00:00Z'),
            viewCount: 500n,
          },
        ].map((vod) => ({
          ...vod,
          categoryId,
          durationSeconds,
          videoUrl: `https://media.example.com/vod/${vod.slug}.mp4`,
        })),
        skipDuplicates: true,
      });
      inserted += count;
    }
    return inserted;
  });
}

try {
  const inserted = await seedVod();
  console.log(`Đã thêm ${inserted} bản ghi VOD mẫu.`);
} catch (error) {
  console.error('Không thể tạo dữ liệu VOD mẫu.', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
