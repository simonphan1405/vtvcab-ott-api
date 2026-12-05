BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- PostgreSQL kiểm tra cả dữ liệu hiện có và hoàn tác migration nếu gặp lịch không hợp lệ.
ALTER TABLE "epg_schedules"
  ADD CONSTRAINT "epg_schedules_valid_time"
    CHECK ("start_time" < "end_time");

ALTER TABLE "epg_schedules"
  ADD CONSTRAINT "epg_schedules_no_overlap"
    EXCLUDE USING gist (
      "channel_id" WITH =,
      tstzrange("start_time", "end_time", '[)') WITH &&
    );

COMMIT;
