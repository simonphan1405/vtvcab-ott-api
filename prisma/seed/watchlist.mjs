import { archivedSlug, episodeSlug } from './vod.mjs';

// Danh sách xem theo key người dùng trong users.mjs.
// An có một VOD đã lưu trữ để thấy API ẩn VOD không còn xuất bản.
const WATCHLISTS = {
  viewerAn: [
    episodeSlug('demo-vod-the-thao', 1),
    episodeSlug('demo-vod-the-thao', 2),
    episodeSlug('demo-vod-phim-tai-lieu', 3),
    archivedSlug('demo-vod-giai-tri'),
  ],
  viewerBinh: [
    episodeSlug('demo-vod-thieu-nhi', 1),
    episodeSlug('demo-vod-am-thuc', 4),
    episodeSlug('demo-vod-tin-tuc', 8),
  ],
  viewerChi: [episodeSlug('demo-vod-giai-tri', 5)],
};

/** @returns số mục mới. Khóa chính (userId, vodId) giúp chạy lại không tạo bản trùng. */
export async function seedWatchlists(tx, userIds, vodIds) {
  const data = Object.entries(WATCHLISTS).flatMap(([userKey, slugs]) =>
    slugs.map((slug, index) => {
      const userId = userIds[userKey];
      const vodId = vodIds[slug];
      if (!userId || !vodId) {
        throw new Error(`Thiếu người dùng ${userKey} hoặc VOD ${slug}`);
      }
      // Cách nhau một giờ để thứ tự "mới thêm trước" ổn định.
      return { userId, vodId, addedAt: new Date(Date.UTC(2026, 1, 1, index)) };
    }),
  );
  const { count } = await tx.watchlist.createMany({
    data,
    skipDuplicates: true,
  });
  return { count };
}
