-- 013_gllenmaxx_test_users.sql
-- Add Gllenmaxx Gmail-based test holders.

INSERT INTO public.laptop_holders (
  username,
  employee_id,
  laptop_serial_no,
  laptop_name,
  laptop_model,
  email
) VALUES
  ('Akaram', 'EMP1045', 'DELL12345', 'Dell', 'Laptop', 'akaram.s.saifi@gmail.com'),
  ('Akram', 'EMP1046', 'HP12346', 'HP', 'Laptop', 'as36193@gmail.com'),
  ('Asjad', 'EMP1047', 'DELL12347', 'Dell', 'Laptop', 'asjad.s.saifi@gmail.com')
ON CONFLICT (laptop_serial_no) DO UPDATE
SET
  username = EXCLUDED.username,
  employee_id = EXCLUDED.employee_id,
  laptop_name = EXCLUDED.laptop_name,
  laptop_model = EXCLUDED.laptop_model,
  email = EXCLUDED.email,
  updated_at = NOW();
