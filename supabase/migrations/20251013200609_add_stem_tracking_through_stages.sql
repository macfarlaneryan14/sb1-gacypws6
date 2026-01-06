/*
  # Add Stem Tracking Through Stages

  1. Changes to trimming_totes
    - Add `additional_stems_weight` column to track extra stems found during trimming
    - Bucking stems automatically flow through + additional stems from trimming
  
  2. Changes to bagging_totes
    - Stems from bucking and trimming flow through automatically (calculated, not stored)
  
  3. Changes to final_audit
    - Add `additional_stems_weight` column to track extra stems found during final audit
    - Total stems = bucking stems + trimming additional stems + final audit additional stems
  
  4. Important Notes
    - Bucking stem weight is the base that flows through all stages
    - Additional stems can be recorded at trimming and final audit stages
    - The final_audit.stems_weight field will now represent total stems from all sources
*/

-- Add additional_stems_weight to trimming_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trimming_totes' AND column_name = 'additional_stems_weight'
  ) THEN
    ALTER TABLE trimming_totes ADD COLUMN additional_stems_weight numeric DEFAULT 0;
  END IF;
END $$;

-- Add additional_stems_weight to final_audit
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'final_audit' AND column_name = 'additional_stems_weight'
  ) THEN
    ALTER TABLE final_audit ADD COLUMN additional_stems_weight numeric DEFAULT 0;
  END IF;
END $$;