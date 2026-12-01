-- Vòng quay chọn quán ăn hằng ngày.
-- `restaurants` là danh sách predefine chung (ai cũng thêm/xoá/sửa được).
-- `restaurant_votes` lưu upvote theo (quán, người, ngày) — unique để mỗi người
-- chỉ vote 1 lần cho mỗi quán trong 1 ngày; bỏ vote thì xoá row.
CREATE TABLE restaurants (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL UNIQUE,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON restaurants(name);

ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_anon" ON restaurants FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE TABLE restaurant_votes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id  uuid NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  voter_name     text NOT NULL,
  vote_date      date NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, voter_name, vote_date)
);

CREATE INDEX ON restaurant_votes(vote_date);
CREATE INDEX ON restaurant_votes(restaurant_id, vote_date);

ALTER TABLE restaurant_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_anon" ON restaurant_votes FOR ALL TO anon USING (true) WITH CHECK (true);
