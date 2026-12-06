import { ContentStatus } from '@prisma/client';

// Mỗi loạt có 8 tập PUBLISHED, 1 bản DRAFT và 1 bản ARCHIVED để thử lọc theo trạng thái.
export const SERIES = [
  {
    categorySlug: 'demo-vod-the-thao',
    title: 'Bóng đá cuối tuần',
    durationSeconds: 1560,
  },
  {
    categorySlug: 'demo-vod-phim-tai-lieu',
    title: 'Khám phá Việt Nam',
    durationSeconds: 2040,
  },
  {
    categorySlug: 'demo-vod-giai-tri',
    title: 'Giai điệu cuối tuần',
    durationSeconds: 1800,
  },
  {
    categorySlug: 'demo-vod-tin-tuc',
    title: 'Bản tin 60 giây',
    durationSeconds: 60,
  },
  {
    categorySlug: 'demo-vod-thieu-nhi',
    title: 'Vườn cổ tích',
    durationSeconds: 720,
  },
  {
    categorySlug: 'demo-vod-am-thuc',
    title: 'Hương vị ba miền',
    durationSeconds: 1320,
  },
];

/** Slug của tập PUBLISHED thứ n trong một loạt. Watchlist dùng để tham chiếu VOD. */
export const episodeSlug = (categorySlug, episode) =>
  `${categorySlug}-tap-${episode}`;
export const archivedSlug = (categorySlug) => `${categorySlug}-luu-tru`;

function buildSeries(
  { categorySlug, title, durationSeconds },
  categoryId,
  authorId,
) {
  const published = Array.from({ length: 8 }, (_, index) => ({
    slug: episodeSlug(categorySlug, index + 1),
    title: `${title} - Tập ${index + 1}`,
    status: ContentStatus.PUBLISHED,
    publishedAt: new Date(Date.UTC(2026, 0, index + 1)),
    viewCount: BigInt((index + 1) * 125),
  }));
  return [
    ...published,
    {
      slug: `${categorySlug}-ban-nhap`,
      title: `${title} - Bản nháp`,
      status: ContentStatus.DRAFT,
      publishedAt: null,
      viewCount: 0n,
    },
    {
      slug: archivedSlug(categorySlug),
      title: `${title} - Tập lưu trữ`,
      status: ContentStatus.ARCHIVED,
      publishedAt: new Date('2025-12-31T00:00:00Z'),
      viewCount: 500n,
    },
  ].map((vod) => ({
    ...vod,
    categoryId,
    authorId,
    durationSeconds,
    description: `${vod.title}. Nội dung mẫu cho môi trường phát triển.`,
    videoUrl: `https://media.example.com/vod/${vod.slug}.mp4`,
    thumbnailUrl: `https://cdn.example.com/thumbnails/${vod.slug}.jpg`,
  }));
}

/**
 * Tạo VOD mẫu. Slug là khóa tự nhiên nên chạy lại không tạo bản trùng
 * và không ghi đè bản ghi đã chỉnh sửa.
 * @returns số bản ghi mới và map từ slug sang id.
 */
export async function seedVod(tx, categoryIds, authorId) {
  const data = SERIES.flatMap((series) => {
    const categoryId = categoryIds[series.categorySlug];
    if (categoryId === undefined) {
      throw new Error(`Thiếu danh mục ${series.categorySlug} cho VOD mẫu`);
    }
    return buildSeries(series, categoryId, authorId);
  });
  const { count } = await tx.vodContent.createMany({
    data,
    skipDuplicates: true,
  });
  const rows = await tx.vodContent.findMany({
    where: { slug: { in: data.map((vod) => vod.slug) } },
    select: { id: true, slug: true },
  });
  return {
    count,
    ids: Object.fromEntries(rows.map((row) => [row.slug, row.id])),
  };
}
