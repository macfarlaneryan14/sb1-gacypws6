/*
  # Add Service Selection System

  1. Changes to cocs table
    - Replace single `track` column with flexible `services` JSONB column
    - Services array contains list of processing services selected for this COC
    - Examples: ['drying', 'final_audit'], ['bucking', 'machine_trim', 'hand_trim'], etc.

  2. Available Services
    Available services that can be selected:
    - 'drying' - Drying only (intake → drying_out → final_audit)
    - 'bucking' - Bucking out stems from buds (intake → bucking → final_audit)
    - 'machine_trim' - Machine trimming (requires bucking first)
    - 'hand_trim' - Manual hand trimming (requires bucking first)
    
    Service combinations map to stage progressions:
    - Drying only: intake → drying_out → final_audit
    - Drying and bucking: intake → drying_out → bucking → final_audit
    - Drying, bucking, machine trim: intake → drying_out → bucking → machine_trim → final_audit
    - Drying, bucking, machine trim, hand trim: intake → drying_out → bucking → machine_trim → trimming → bagging → final_audit
    - Drying, bucking, hand trim: intake → drying_out → bucking → trimming → bagging → final_audit
    - Bucking, machine trim, hand trim: intake → bucking → machine_trim → trimming → bagging → final_audit
    - Bucking, machine trim: intake → bucking → machine_trim → final_audit
    - Bucking, hand trim: intake → bucking → trimming → bagging → final_audit
    - Bucking only: intake → bucking → final_audit
    - Machine trim, hand trim: intake → machine_trim → trimming → bagging → final_audit
    - Machine trim only: intake → machine_trim → final_audit
    - Hand trim only: intake → trimming → bagging → final_audit

  3. Migration Strategy
    - Add new services column (JSONB)
    - Migrate existing track values to services array
    - Keep track column temporarily for backwards compatibility
    - Default services to ['drying', 'bucking', 'hand_trim'] for new records

  4. Security
    - No new tables, existing RLS policies apply

  5. Important Notes
    - Services can be changed after manifest creation
    - Different strains on same manifest can have different services
    - No validation prevents "illogical" combinations (material may arrive pre-processed)
    - All workflows always include intake and final_audit stages
*/

-- Add services column to cocs table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'services'
  ) THEN
    ALTER TABLE cocs ADD COLUMN services jsonb DEFAULT '["drying", "bucking", "hand_trim"]'::jsonb;
  END IF;
END $$;

-- Migrate existing track values to services array
DO $$
BEGIN
  -- Update records with track = 'drying'
  UPDATE cocs 
  SET services = '["drying"]'::jsonb 
  WHERE track = 'drying' AND (services IS NULL OR services = '["drying", "bucking", "hand_trim"]'::jsonb);

  -- Update records with track = 'bucking'
  UPDATE cocs 
  SET services = '["bucking"]'::jsonb 
  WHERE track = 'bucking' AND (services IS NULL OR services = '["drying", "bucking", "hand_trim"]'::jsonb);

  -- Update records with track = 'machine_trim'
  UPDATE cocs 
  SET services = '["bucking", "machine_trim"]'::jsonb 
  WHERE track = 'machine_trim' AND (services IS NULL OR services = '["drying", "bucking", "hand_trim"]'::jsonb);

  -- Update records with track = 'hand_trim'
  UPDATE cocs 
  SET services = '["drying", "bucking", "hand_trim"]'::jsonb 
  WHERE track = 'hand_trim' AND (services IS NULL OR services = '["drying", "bucking", "hand_trim"]'::jsonb);
END $$;

-- Set default for any NULL services
UPDATE cocs 
SET services = '["drying", "bucking", "hand_trim"]'::jsonb 
WHERE services IS NULL;

-- Make services NOT NULL now that all records have values
ALTER TABLE cocs ALTER COLUMN services SET NOT NULL;
