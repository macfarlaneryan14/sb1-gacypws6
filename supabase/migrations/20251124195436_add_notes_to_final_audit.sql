/*
  # Add Notes to Final Audit

  1. Changes to final_audit table
    - Add `notes` column (text, nullable) to store shipping room information
    - This allows users to record rack placement and other shipping room details

  2. Notes
    - Notes field is optional to maintain backward compatibility
    - Intended for recording shipping room information like rack placement
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'final_audit' AND column_name = 'notes'
  ) THEN
    ALTER TABLE final_audit ADD COLUMN notes text;
  END IF;
END $$;