// Khung chương trình trong một ngày, giờ địa phương Việt Nam (UTC+7).
// Mỗi chương trình kết thúc khi chương trình kế tiếp bắt đầu; chương trình cuối kết thúc lúc 24:00.
// Mỗi khung phủ kín 24 giờ nên lịch luôn liên tục và không chồng lấn.
const GRIDS = {
  news: [
    ['00:00', 'Bản tin đêm'],
    ['05:30', 'Chào buổi sáng'],
    ['08:00', 'Thời sự sáng'],
    ['11:30', 'Bản tin trưa'],
    ['13:00', 'Phóng sự điều tra'],
    ['17:00', 'Tin tức chiều'],
    ['19:00', 'Thời sự 19 giờ'],
    ['20:00', 'Tiêu điểm quốc tế'],
    ['22:00', 'Bản tin cuối ngày'],
  ],
  sports: [
    ['00:00', 'Phát lại trận đấu'],
    ['06:00', 'Thể thao buổi sáng'],
    ['09:00', 'Bình luận bóng đá'],
    ['12:00', 'Bản tin thể thao trưa'],
    ['14:00', 'Trực tiếp quần vợt'],
    ['18:00', 'Góc nhìn chuyên gia'],
    ['19:30', 'Trực tiếp bóng đá'],
    ['21:30', 'Tổng hợp vòng đấu'],
    ['23:00', 'Bàn thắng đẹp'],
  ],
  general: [
    ['00:00', 'Phim đêm khuya'],
    ['06:00', 'Ca nhạc buổi sáng'],
    ['08:00', 'Phim truyện sáng'],
    ['12:00', 'Gameshow giải trí'],
    ['14:00', 'Phim truyện chiều'],
    ['18:00', 'Hậu trường điện ảnh'],
    ['20:00', 'Phim truyện tối'],
    ['22:00', 'Talkshow cuối ngày'],
  ],
  kids: [
    ['00:00', 'Nhạc ru'],
    ['06:00', 'Hoạt hình buổi sáng'],
    ['09:00', 'Em học tiếng Anh'],
    ['11:00', 'Khoa học vui'],
    ['14:00', 'Hoạt hình chiều'],
    ['18:00', 'Chuyện cổ tích'],
    ['20:00', 'Phim thiếu nhi'],
    ['22:00', 'Nhạc ru'],
  ],
};

const VN_OFFSET = '+07:00';
// Hôm qua đến 2 ngày tới để luôn có chương trình đã chiếu, đang chiếu và sắp chiếu.
const DAY_OFFSETS = [-1, 0, 1, 2];

/** Ngày hiện tại theo giờ Việt Nam, dạng YYYY-MM-DD, cộng thêm `offset` ngày. */
function vnDate(offset) {
  const vnNow = new Date(Date.now() + 7 * 3_600_000);
  vnNow.setUTCDate(vnNow.getUTCDate() + offset);
  return vnNow.toISOString().slice(0, 10);
}

const at = (date, time) => new Date(`${date}T${time}:00${VN_OFFSET}`);

function buildDay(channelId, grid, date) {
  // Việt Nam không có giờ mùa hè nên một ngày luôn dài đúng 24 giờ.
  const endOfDay = new Date(at(date, '00:00').getTime() + 86_400_000);
  return grid.map(([start, title], index) => {
    const next = grid[index + 1];
    const endTime = next ? at(date, next[0]) : endOfDay;
    return {
      channelId,
      programTitle: title,
      description: `${title}. Chương trình mẫu cho môi trường phát triển.`,
      startTime: at(date, start),
      endTime,
    };
  });
}

/**
 * Tạo lịch EPG cho tất cả kênh mẫu trong 4 ngày quanh hôm nay.
 * ON CONFLICT DO NOTHING (skipDuplicates) bỏ qua mọi suất chiếu vi phạm ràng buộc
 * epg_schedules_no_overlap, nên chạy lại seed không tạo lịch trùng và không ghi đè lịch đã sửa.
 * @returns số suất chiếu mới.
 */
export async function seedEpg(tx, channels, createdById) {
  const data = channels.flatMap(({ id, grid }) =>
    DAY_OFFSETS.flatMap((offset) =>
      buildDay(id, GRIDS[grid], vnDate(offset)).map((show) => ({
        ...show,
        createdById,
      })),
    ),
  );
  const { count } = await tx.epgSchedule.createMany({
    data,
    skipDuplicates: true,
  });
  return { count };
}
