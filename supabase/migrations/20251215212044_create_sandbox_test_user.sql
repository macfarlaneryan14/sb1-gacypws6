/*
  # Create Sandbox Test User

  Creates a test user for sandbox environment with proper authentication setup.

  1. User Details
    - Email: test.user@trimco.com
    - Password: test123
    - Email confirmed: yes
    - All auth fields properly configured

  2. Security Question
    - Question: What was the name of your first pet?
    - Answer: test (hashed)
*/

-- Insert test user with all required fields
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  invited_at,
  confirmation_token,
  confirmation_sent_at,
  recovery_token,
  recovery_sent_at,
  email_change_token_new,
  email_change,
  email_change_sent_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  created_at,
  updated_at,
  phone,
  phone_confirmed_at,
  phone_change,
  phone_change_token,
  phone_change_sent_at,
  email_change_token_current,
  email_change_confirm_status,
  banned_until,
  reauthentication_token,
  reauthentication_sent_at
)
SELECT
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'test.user@trimco.com',
  crypt('test123', gen_salt('bf')),
  now(),
  NULL,
  '',
  NULL,
  '',
  NULL,
  '',
  '',
  NULL,
  NULL,
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  false,
  now(),
  now(),
  NULL,
  NULL,
  '',
  '',
  NULL,
  '',
  0,
  NULL,
  '',
  NULL
WHERE NOT EXISTS (
  SELECT 1 FROM auth.users WHERE email = 'test.user@trimco.com'
);

-- Insert identity for the test user
INSERT INTO auth.identities (
  id,
  user_id,
  provider_id,
  provider,
  identity_data,
  last_sign_in_at,
  created_at,
  updated_at
)
SELECT
  gen_random_uuid(),
  u.id,
  u.id::text,
  'email',
  jsonb_build_object(
    'sub', u.id::text,
    'email', 'test.user@trimco.com',
    'email_verified', true,
    'phone_verified', false
  ),
  now(),
  now(),
  now()
FROM auth.users u
WHERE u.email = 'test.user@trimco.com'
AND NOT EXISTS (
  SELECT 1 FROM auth.identities WHERE user_id = u.id
);

-- Insert security question for the test user
INSERT INTO security_questions (
  user_id,
  question,
  answer_hash
)
SELECT
  u.id,
  'What was the name of your first pet?',
  encode(digest('test', 'sha256'), 'base64')
FROM auth.users u
WHERE u.email = 'test.user@trimco.com'
AND NOT EXISTS (
  SELECT 1 FROM security_questions WHERE user_id = u.id
);
