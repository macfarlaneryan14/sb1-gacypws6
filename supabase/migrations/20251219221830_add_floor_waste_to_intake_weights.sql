/*
  # Add Floor Waste to Intake Weights

  1. Changes
    - Add `floor_waste` column to `intake_weights` table
    - Tracks material lost during intake processing (spills, cleanup, etc.)
  
  2. Details
    - Column type: numeric
    - Default value: 0
    - All weights are stored in grams (manifest unit)
    - NOT NULL with default to ensure data integrity
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'intake_weights' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE intake_weights ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;
