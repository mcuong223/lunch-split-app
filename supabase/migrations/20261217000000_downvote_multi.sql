-- Chuyển vòng quay sang mô hình "mana": mỗi người có N mana upvote và M mana
-- downvote / ngày, chia đều cho các quán họ vote → cho phép downvote nhiều
-- quán trong 1 ngày.
--
-- PK cũ (voter_name, vote_date) ép 1 downvote/ngày — không còn phù hợp.
-- Thay bằng cột id làm PK + UNIQUE (restaurant_id, voter_name, vote_date)
-- để toggle đúng kiểu như bảng upvote (restaurant_votes).
ALTER TABLE restaurant_downvotes DROP CONSTRAINT restaurant_downvotes_pkey;
ALTER TABLE restaurant_downvotes ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE restaurant_downvotes ADD PRIMARY KEY (id);
ALTER TABLE restaurant_downvotes
  ADD CONSTRAINT restaurant_downvotes_unique UNIQUE (restaurant_id, voter_name, vote_date);
