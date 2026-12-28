-- 004_seed_gllenmaxx.sql
-- Seed Gllenmaxx organization defaults, issue categories, and sample laptop holders

INSERT INTO organization_settings (
  id, company_name, tagline, corporate_address, hq_address,
  contact_phone, website, support_email, working_hours, timezone
) VALUES (
  1,
  'Gllenmaxx',
  'IT Support Operations',
  'PLOT NO. 583 SAMSHAD GARDEN, Ghaziabad, Uttar Pradesh 201001',
  '',
  '+917906534729',
  'https://www.gllenmaxx.com/',
  'hr@gllenmaxx.com',
  'Mon to Sat 9:30AM to 6:30PM IST',
  'Asia/Kolkata'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO issue_categories (code, label, is_active, sort_order) VALUES
  ('battery', 'Battery', true, 1),
  ('charger', 'Charger', true, 2),
  ('screen', 'Screen / Display', true, 3),
  ('keyboard', 'Keyboard', true, 4),
  ('trackpad', 'Trackpad', true, 5),
  ('slow', 'Slow or Hanging', true, 6),
  ('software', 'Software / OS', true, 7),
  ('network', 'Network / WiFi', true, 8),
  ('bluetooth', 'Bluetooth', true, 9),
  ('overheating', 'Overheating / Fan', true, 10),
  ('other', 'Other', true, 11)
ON CONFLICT (code) DO UPDATE SET label = EXCLUDED.label, sort_order = EXCLUDED.sort_order;

INSERT INTO laptop_holders (username, employee_id, laptop_serial_no, laptop_name, laptop_model, email) VALUES
  ('Rahul Sharma', 'EMP1042', 'DL5420X9A1', 'DESKTOP-4VFFMB9', '5420', 'rahul.sharma@gllenmaxx.com'),
  ('Priya Verma', 'EMP1043', 'HP840G9B22', 'HP EliteBook', '840 G9', 'priya.verma@gllenmaxx.com'),
  ('Amit Patel', 'EMP1044', 'LNX1C9Z33', 'Lenovo ThinkPad', 'X1 Carbon', 'amit.patel@gllenmaxx.com'),
  ('Akaram', 'EMP1045', 'DELL12345', 'Dell', 'Laptop', 'akaram.s.saifi@gmail.com'),
  ('Akram', 'EMP1046', 'HP12346', 'HP', 'Laptop', 'as36193@gmail.com'),
  ('Asjad', 'EMP1047', 'DELL12347', 'Dell', 'Laptop', 'asjad.s.saifi@gmail.com')
ON CONFLICT (laptop_serial_no) DO NOTHING;

-- Seed initial IT Admin record (after creating the user in Supabase Auth, login matches by email)
INSERT INTO it_users (full_name, email, role, is_active) VALUES
  ('Gllenmaxx IT Admin', 'hr@gllenmaxx.com', 'admin', true)
ON CONFLICT (email) DO NOTHING;
