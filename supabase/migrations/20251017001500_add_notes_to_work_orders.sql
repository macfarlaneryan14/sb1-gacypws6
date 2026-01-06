/*
  # Add Notes Column to Work Orders

  ## Overview
  Adds a notes field to work orders to allow users to add custom notes to work order reports.

  ## 1. Changes
    - Add `notes` column to `work_orders` table
      - Type: text
      - Default: empty string
      - Nullable: false

  ## 2. Notes
    - Notes are editable from the Work Order Report view
    - Notes will appear in the printed report
*/

-- Add notes column to work_orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_orders' AND column_name = 'notes'
  ) THEN
    ALTER TABLE work_orders ADD COLUMN notes text DEFAULT '' NOT NULL;
  END IF;
END $$;
