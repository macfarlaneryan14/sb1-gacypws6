/*
  # Add Facility Field to Work Orders

  1. Changes
    - Add `facility` column to `work_orders` table
      - Values: 'Lancaster', 'Salinas'
      - Auto-populates based on work order name (WO GF = Lancaster, others = Salinas)

  2. Notes
    - Existing work orders will be updated based on their name
    - WO GF prefix indicates Lancaster facility
    - All other work orders default to Salinas facility
*/

-- Add facility column
ALTER TABLE work_orders
ADD COLUMN IF NOT EXISTS facility text DEFAULT 'Salinas';

-- Update existing work orders based on name
UPDATE work_orders
SET facility = CASE
  WHEN name LIKE 'WO GF%' THEN 'Lancaster'
  ELSE 'Salinas'
END;

-- Add check constraint to ensure valid facility values
ALTER TABLE work_orders
ADD CONSTRAINT work_orders_facility_check
CHECK (facility IN ('Lancaster', 'Salinas'));
