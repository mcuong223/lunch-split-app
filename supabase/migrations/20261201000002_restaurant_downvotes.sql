-- Downvote: mỗi người chỉ được downvote 1 quán / ngày.
-- PK (voter_name, vote_date) đảm bảo ràng buộc này ở tầng DB — client upsert
-- để "chuyển" downvote sang quán khác là tự nhiên.
CREATE TABLE restaurant_downvotes (
  voter_name    text NOT NULL,
  vote_date     date NOT NULL,
  restaurant_id uuid NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (voter_name, vote_date)
);

CREATE INDEX ON restaurant_downvotes(vote_date);
CREATE INDEX ON restaurant_downvotes(restaurant_id, vote_date);

ALTER TABLE restaurant_downvotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow_all_anon" ON restaurant_downvotes FOR ALL TO anon USING (true) WITH CHECK (true);
