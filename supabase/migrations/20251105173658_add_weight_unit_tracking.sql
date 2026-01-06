/*
  # Add Weight Unit Tracking to COCs

  ## Overview
  Adds support for tracking the original weight unit (lb or g) from manifests to preserve accurate weight information throughout the workflow.

  ## 1. New Column
  - `manifest_weight_unit` (text) - Stores the unit ('lb' or 'g') from the original manifest

  ## 2. Changes
  - Add column to cocs table with default 'g' for existing records
  - This allows proper handling of pounds vs grams throughout the processing stages

  ## Important Notes
  - Existing records will default to 'g' (grams)
  - New records will store the actual unit from the manifest PDF
  - Intake and other stages should respect this unit when displaying weights
*/

-- Add manifest_weight_unit column to cocs table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'manifest_weight_unit'
  ) THEN
    ALTER TABLE cocs ADD COLUMN manifest_weight_unit text DEFAULT 'g';
  END IF;
END $$;

-- Update existing records to have 'g' as default unit
UPDATE cocs SET manifest_weight_unit = 'g' WHERE manifest_weight_unit IS NULL;