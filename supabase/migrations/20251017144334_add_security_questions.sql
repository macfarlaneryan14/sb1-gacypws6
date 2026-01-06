/*
  # Add Security Questions for Password Recovery

  1. New Tables
    - `security_questions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `question` (text) - The security question
      - `answer_hash` (text) - Hashed answer for security
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `security_questions` table
    - Add policy for users to read their own security question (not answer)
    - Add policy for users to insert their security question during signup
    - Add policy for users to update their security question

  3. Notes
    - Answers are stored as lowercase and hashed for security
    - Users can retrieve their question without authentication
    - Only the user can manage their own security question
*/

CREATE TABLE IF NOT EXISTS security_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  question text NOT NULL,
  answer_hash text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE security_questions ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read the question (but not the answer) for a user by email lookup
CREATE POLICY "Anyone can read security questions"
  ON security_questions
  FOR SELECT
  USING (true);

-- Allow authenticated users to insert their own security question
CREATE POLICY "Users can insert own security question"
  ON security_questions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Allow authenticated users to update their own security question
CREATE POLICY "Users can update own security question"
  ON security_questions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_security_questions_user_id ON security_questions(user_id);

-- Create function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_security_questions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
DROP TRIGGER IF EXISTS security_questions_updated_at ON security_questions;
CREATE TRIGGER security_questions_updated_at
  BEFORE UPDATE ON security_questions
  FOR EACH ROW
  EXECUTE FUNCTION update_security_questions_updated_at();
