-- Cấu hình dùng chung toàn team, đổi được lúc chạy mà không cần redeploy.
-- Hiện chỉ dùng cho key 'season_theme' (giá trị: auto | none | midautumn |
-- christmas | tet). Client đọc lúc khởi động; không có row thì fallback về
-- VITE_SEASON_THEME đã nhúng trong bundle.
CREATE TABLE app_settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_anon" ON app_settings FOR ALL TO anon USING (true) WITH CHECK (true);
