BEGIN;

CREATE TABLE "epg_cache_version" (
  "id" SMALLINT PRIMARY KEY CHECK ("id" = 1),
  "version" UUID NOT NULL DEFAULT gen_random_uuid()
);

INSERT INTO "epg_cache_version" ("id") VALUES (1);

CREATE FUNCTION "rotate_epg_cache_version"() RETURNS trigger
LANGUAGE plpgsql
SET search_path FROM CURRENT
AS $$
BEGIN
  UPDATE "epg_cache_version" SET "version" = gen_random_uuid() WHERE "id" = 1;
  RETURN NULL;
END;
$$;

-- Đổi phiên bản cùng giao dịch với thao tác ghi, kể cả khi khóa ngoại xóa lịch hoặc đặt người tạo thành NULL.
CREATE TRIGGER "epg_schedules_cache_version"
AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON "epg_schedules"
FOR EACH STATEMENT EXECUTE FUNCTION "rotate_epg_cache_version"();

-- Ẩn hoặc bật lại kênh làm thay đổi lịch mà người xem được phép thấy.
CREATE TRIGGER "channels_epg_cache_version"
AFTER UPDATE OF "is_live" ON "channels"
FOR EACH ROW WHEN (OLD."is_live" IS DISTINCT FROM NEW."is_live")
EXECUTE FUNCTION "rotate_epg_cache_version"();

COMMIT;
