/*
  # Add Floor Waste Tracking to All Stages

  1. Changes
    - Add `floor_waste` column to all stage tables where material tracking occurs
    - Tables updated:
      - drying_out_totes
      - bucking_totes
      - machine_trim_totes
      - trimming_totes
      - machine_trim_out_totes
      - trimming_out_totes
      - bagging_in_totes
      - final_audit
    
  2. Notes
    - Floor waste is material lost during processing (spills, cleanup, etc.)
    - Default value is 0 to ensure existing records remain valid
    - All weights are stored in grams (manifest unit)
*/

-- Add floor_waste to drying_out_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'drying_out_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE drying_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to bucking_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bucking_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE bucking_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to machine_trim_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'machine_trim_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE machine_trim_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to trimming_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trimming_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE trimming_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to machine_trim_out_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'machine_trim_out_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE machine_trim_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to trimming_out_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trimming_out_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE trimming_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to bagging_in_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bagging_in_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE bagging_in_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to final_audit
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'final_audit' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE final_audit ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;
