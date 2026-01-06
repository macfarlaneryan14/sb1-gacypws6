/*
  # Add Package Tag to COCs

  ## Overview
  Adds package tag field to COCs table to store unique METRC package identifiers.

  ## 1. Changes to cocs table
    - Add `package_tag` column to store the unique package identifier from METRC manifests
    - Example: 1A4060300003AB7000002233

  ## 2. Notes
    - Package tags are extracted from PDF manifests during parsing
    - Each strain/package has a unique tag for tracking purposes
*/

-- Add package_tag column to cocs table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'package_tag'
  ) THEN
    ALTER TABLE cocs ADD COLUMN package_tag text;
  END IF;
END $$;