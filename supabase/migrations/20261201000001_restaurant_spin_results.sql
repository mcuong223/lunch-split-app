-- Lưu kết quả quay số của mỗi ngày (1 row / ngày).
-- Mỗi lần quay sẽ upsert, đè kết quả cũ — client có yêu cầu confirmation
-- trước khi quay lại nếu đã có kết quả.
CREATE TABLE restaurant_spin_results (
  vote_date      date PRIMARY KEY,
  restaurant_id  uuid NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  spun_by        text NOT NULL,
  spun_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON restaurant_spin_results(restaurant_id);

ALTER TABLE restaurant_spin_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_anon" ON restaurant_spin_results FOR ALL TO anon USING (true) WITH CHECK (true);
