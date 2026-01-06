/*
  # Remove tote_label column from intake_weights table

  1. Changes
    - Remove `tote_label` column from `intake_weights` table as it is no longer needed
  
  2. Notes
    - This is a safe operation as the column is optional and not used in the application
*/

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'intake_weights' AND column_name = 'tote_label'
  ) THEN
    ALTER TABLE intake_weights DROP COLUMN tote_label;
  END IF;
END $$;
