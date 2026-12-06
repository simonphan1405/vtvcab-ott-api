// Kênh mẫu với mã DEMO- và URL giả trên example.com. grid chọn khung chương trình EPG.
export const CHANNELS = [
  { code: 'DEMO-THOI-SU', name: 'Kênh Thời sự', grid: 'news' },
  { code: 'DEMO-THE-THAO', name: 'Kênh Thể thao', grid: 'sports' },
  { code: 'DEMO-BONG-DA', name: 'Kênh Bóng đá', grid: 'sports' },
  { code: 'DEMO-PHIM-VIET', name: 'Kênh Phim Việt', grid: 'general' },
  { code: 'DEMO-GIAI-TRI', name: 'Kênh Giải trí', grid: 'general' },
  { code: 'DEMO-THIEU-NHI', name: 'Kênh Thiếu nhi', grid: 'kids' },
  { code: 'DEMO-DU-LICH', name: 'Kênh Du lịch', grid: 'general' },
  // Kênh tạm ngừng phát: USER không thấy kênh và lịch của kênh, ADMIN vẫn thấy.
  {
    code: 'DEMO-BAO-TRI',
    name: 'Kênh đang bảo trì',
    grid: 'general',
    isLive: false,
  },
];

/** @returns số bản ghi mới và danh sách kênh mẫu kèm id. */
export async function seedChannels(tx) {
  const { count } = await tx.channel.createMany({
    data: CHANNELS.map(({ code, name, isLive = true }) => {
      const path = code.toLowerCase();
      return {
        code,
        name,
        isLive,
        streamUrl: `https://live.example.com/${path}/index.m3u8`,
        logoUrl: `https://cdn.example.com/logos/${path}.png`,
      };
    }),
    skipDuplicates: true,
  });
  const rows = await tx.channel.findMany({
    where: { code: { in: CHANNELS.map((channel) => channel.code) } },
    select: { id: true, code: true },
  });
  const idByCode = new Map(rows.map((row) => [row.code, row.id]));
  return {
    count,
    channels: CHANNELS.map((channel) => ({
      ...channel,
      id: idByCode.get(channel.code),
    })),
  };
}
