// Tiền tố demo- giúp nhận ra và dọn dữ liệu mẫu. Giữ nguyên các slug đã có từ seed VOD cũ.
export const CATEGORIES = [
  { slug: 'demo-vod-the-thao', name: 'Thể thao' },
  { slug: 'demo-vod-phim-tai-lieu', name: 'Phim tài liệu' },
  { slug: 'demo-vod-giai-tri', name: 'Giải trí' },
  { slug: 'demo-vod-tin-tuc', name: 'Tin tức' },
  { slug: 'demo-vod-thieu-nhi', name: 'Thiếu nhi' },
  { slug: 'demo-vod-am-thuc', name: 'Ẩm thực' },
  // Danh mục chưa có VOD để thử xóa thành công. Các danh mục khác trả 409 khi xóa.
  { slug: 'demo-vod-du-lich', name: 'Du lịch' },
];

/** @returns số bản ghi mới và map từ slug sang id. */
export async function seedCategories(tx) {
  const { count } = await tx.category.createMany({
    data: CATEGORIES,
    skipDuplicates: true,
  });
  const rows = await tx.category.findMany({
    where: { slug: { in: CATEGORIES.map((category) => category.slug) } },
    select: { id: true, slug: true },
  });
  return {
    count,
    ids: Object.fromEntries(rows.map((row) => [row.slug, row.id])),
  };
}
