BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Giữ nguyên index trên các cơ sở dữ liệu đã tạo index này thủ công.
CREATE INDEX IF NOT EXISTS "idx_vod_contents_title_trgm"
  ON "vod_contents" USING GIN ("title" gin_trgm_ops);

COMMIT;
