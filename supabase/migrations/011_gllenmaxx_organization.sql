-- 011_gllenmaxx_organization.sql
-- Replace the original organization defaults with Gllenmaxx test values.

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

UPDATE public.it_users
SET full_name = 'Gllenmaxx IT Admin'
WHERE email = 'hr@gllenmaxx.com';

UPDATE public.laptop_holders
SET laptop_name = 'DESKTOP-4VFFMB9',
    email = 'rahul.sharma@gllenmaxx.com'
WHERE employee_id = 'EMP1042' AND laptop_serial_no = 'DL5420X9A1';

UPDATE public.laptop_holders
SET email = 'priya.verma@gllenmaxx.com'
WHERE employee_id = 'EMP1043' AND laptop_serial_no = 'HP840G9B22';

UPDATE public.laptop_holders
SET email = 'amit.patel@gllenmaxx.com'
WHERE employee_id = 'EMP1044' AND laptop_serial_no = 'LNX1C9Z33';
