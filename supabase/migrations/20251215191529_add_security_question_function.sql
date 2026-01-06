/*
  # Add Function to Insert Security Questions
  
  1. New Functions
    - `insert_security_question` - Allows users to insert their security question after signup
      - Parameters: user_id (uuid), question (text), answer_hash (text)
      - Returns: boolean indicating success
      - Runs with SECURITY DEFINER to bypass RLS during signup
  
  2. Security
    - Function validates that the user_id exists in auth.users
    - Only allows one security question per user (UNIQUE constraint)
    - Prevents duplicate inserts with ON CONFLICT clause
  
  3. Notes
    - This function is specifically designed to work immediately after signup
    - It bypasses RLS but includes validation to ensure security
*/

-- Create function to insert security question with elevated privileges
CREATE OR REPLACE FUNCTION insert_security_question(
  p_user_id uuid,
  p_question text,
  p_answer_hash text
)
RETURNS boolean
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Validate that the user exists in auth.users
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Invalid user ID';
  END IF;
  
  -- Insert the security question (ON CONFLICT prevents duplicates)
  INSERT INTO security_questions (user_id, question, answer_hash)
  VALUES (p_user_id, p_question, p_answer_hash)
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN true;
END;
$$;

-- Grant execute permission to authenticated and anon users (for signup)
GRANT EXECUTE ON FUNCTION insert_security_question(uuid, text, text) TO authenticated, anon;
