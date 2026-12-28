-- 012_gllenmaxx_contact_details.sql
-- Update live Gllenmaxx contact details and the primary laptop record.

UPDATE public.organization_settings
SET
  company_name = 'Gllenmaxx',
  tagline = 'IT Support Operations',
  corporate_address = 'PLOT NO. 583 SAMSHAD GARDEN, Ghaziabad, Uttar Pradesh 201001',
  hq_address = '',
  contact_phone = '+917906534729',
  website = 'https://www.gllenmaxx.com/',
  support_email = 'hr@gllenmaxx.com',
  working_hours = 'Mon to Sat 9:30AM to 6:30PM IST',
  timezone = 'Asia/Kolkata',
  updated_at = NOW()
WHERE id = 1;

INSERT INTO public.it_users (full_name, email, role, is_active)
VALUES ('Gllenmaxx IT Admin', 'hr@gllenmaxx.com', 'admin', true)
ON CONFLICT (email) DO UPDATE
SET
  full_name = EXCLUDED.full_name,
  role = 'admin',
  is_active = true;

UPDATE public.laptop_holders
SET
  laptop_name = 'DESKTOP-4VFFMB9',
  laptop_model = '5420',
  updated_at = NOW()
WHERE employee_id = 'EMP1042'
  AND laptop_serial_no = 'DL5420X9A1';
