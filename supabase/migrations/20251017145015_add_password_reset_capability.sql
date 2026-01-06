/*
  # Add Password Reset Capability via Edge Function

  1. New Functions
    - `get_user_by_email` - Public function to look up user ID by email (for password reset flow)
    - `verify_security_answer` - Public function to verify security question answer

  2. Security
    - Functions are accessible without authentication for password reset flow
    - Security answers are compared using hashed values
    - No sensitive user data is exposed

  3. Notes
    - These functions enable password reset without requiring admin API access from client
    - Edge function will handle the actual password update using service role
*/

-- Function to get user ID by email (needed for password reset)
CREATE OR REPLACE FUNCTION get_user_by_email(user_email text)
RETURNS TABLE(user_id uuid) 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT id FROM auth.users WHERE email = user_email LIMIT 1;
END;
$$;

-- Function to verify security answer
CREATE OR REPLACE FUNCTION verify_security_answer(
  p_user_id uuid,
  p_answer_hash text
)
RETURNS boolean
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  stored_hash text;
BEGIN
  SELECT answer_hash INTO stored_hash
  FROM security_questions
  WHERE user_id = p_user_id;
  
  RETURN stored_hash = p_answer_hash;
END;
$$;

-- Grant execute permissions to public (needed for unauthenticated password reset)
GRANT EXECUTE ON FUNCTION get_user_by_email(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION verify_security_answer(uuid, text) TO anon, authenticated;
