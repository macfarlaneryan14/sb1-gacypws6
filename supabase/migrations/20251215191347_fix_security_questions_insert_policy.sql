/*
  # Fix Security Questions Insert Policy

  1. Changes
    - Drop the existing restrictive INSERT policy
    - Add a new INSERT policy that allows users to insert security questions during signup
    - The policy now works for both authenticated users and newly signed-up users
    
  2. Security
    - Users can only insert a security question for their own user_id
    - The check ensures auth.uid() matches the user_id being inserted
*/

-- Drop the existing restrictive policy
DROP POLICY IF EXISTS "Users can insert own security question" ON security_questions;

-- Create a new policy that works during signup
CREATE POLICY "Users can insert own security question"
  ON security_questions
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);
