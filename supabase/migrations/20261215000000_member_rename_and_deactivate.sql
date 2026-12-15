-- Deactivate: member nghỉ/không ăn cùng nữa vẫn giữ nguyên dữ liệu, chỉ gắn tag.
ALTER TABLE members ADD COLUMN is_active boolean NOT NULL DEFAULT true;

-- Đổi tên member. Các bảng khác lưu tên dạng text (không FK) nên phải cập nhật
-- theo trong cùng 1 transaction. So khớp không phân biệt hoa thường, giống client.
CREATE OR REPLACE FUNCTION rename_member(p_id uuid, p_new_name text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_old  text;
  v_new  text := trim(p_new_name);
BEGIN
  IF v_new = '' THEN
    RAISE EXCEPTION 'Tên không được để trống';
  END IF;

  SELECT name INTO v_old FROM members WHERE id = p_id FOR UPDATE;
  IF v_old IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy thành viên';
  END IF;
  IF v_old = v_new THEN
    RETURN;
  END IF;

  IF EXISTS (SELECT 1 FROM members WHERE lower(name) = lower(v_new) AND id <> p_id) THEN
    RAISE EXCEPTION 'Tên đã tồn tại' USING ERRCODE = 'unique_violation';
  END IF;

  UPDATE members                 SET name       = v_new WHERE id = p_id;
  UPDATE meals                   SET payer_name = v_new WHERE lower(payer_name) = lower(v_old);
  UPDATE meal_participants       SET name       = v_new WHERE lower(name)       = lower(v_old);
  UPDATE restaurant_votes        SET voter_name = v_new WHERE lower(voter_name) = lower(v_old);
  UPDATE restaurant_downvotes    SET voter_name = v_new WHERE lower(voter_name) = lower(v_old);
  UPDATE restaurant_spin_results SET spun_by    = v_new WHERE lower(spun_by)    = lower(v_old);
END;
$$;

GRANT EXECUTE ON FUNCTION rename_member(uuid, text) TO anon;
