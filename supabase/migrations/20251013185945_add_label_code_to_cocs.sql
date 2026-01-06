/*
  # Add Label Code to COCs

  1. Changes
    - Add `label_code` column to `cocs` table
      - `label_code` (text, nullable) - User-defined label code for identifying strains
  
  2. Notes
    - This field will be used for generating compliance labels
    - Optional field that can be set after manifest upload
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'label_code'
  ) THEN
    ALTER TABLE cocs ADD COLUMN label_code text;
  END IF;
END $$;
