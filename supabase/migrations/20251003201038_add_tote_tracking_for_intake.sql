/*
  # Add Tote Tracking for Intake

  ## Overview
  Updates intake system to support splitting strains into multiple totes with different weights.

  ## 1. Changes to intake_weights table
  - Add `tote_number` column to identify individual totes
  - Add `tote_label` column for custom tote identification
  - Each tote entry is a separate record linked to the same COC

  ## 2. New Columns
  - `tote_number` (integer) - Sequential number for totes in the same COC
  - `tote_label` (text) - Optional custom label for the tote (e.g., "A1", "Blue Tote")

  ## 3. Notes
  - Multiple intake_weight records can now exist for the same coc_id
  - The sum of all tote weights for a COC represents the total actual weight
  - Each tote has its own weight and variance tracking
*/

-- Add tote tracking columns to intake_weights
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'intake_weights' AND column_name = 'tote_number'
  ) THEN
    ALTER TABLE intake_weights ADD COLUMN tote_number integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'intake_weights' AND column_name = 'tote_label'
  ) THEN
    ALTER TABLE intake_weights ADD COLUMN tote_label text;
  END IF;
END $$;

-- Drop the old unique constraint if it exists (since we now allow multiple totes per COC)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'intake_weights_coc_id_key'
  ) THEN
    ALTER TABLE intake_weights DROP CONSTRAINT intake_weights_coc_id_key;
  END IF;
END $$;

-- Add a unique constraint for coc_id + tote_number combination
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'intake_weights_coc_id_tote_number_key'
  ) THEN
    ALTER TABLE intake_weights ADD CONSTRAINT intake_weights_coc_id_tote_number_key UNIQUE(coc_id, tote_number);
  END IF;
END $$;