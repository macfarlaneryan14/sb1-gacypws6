/*
  # Add Due Date to Work Orders

  1. Changes
    - Add `due_date` column to `work_orders` table
      - Type: date
      - Description: Target date for final audit completion
      - Nullable: allows existing work orders to not have a due date initially
  
  2. Purpose
    - Enable production queue scheduling
    - Calculate backwards from due date to determine when each stage should complete
    - Help prioritize work orders in the production queue
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_orders' AND column_name = 'due_date'
  ) THEN
    ALTER TABLE work_orders ADD COLUMN due_date date;
  END IF;
END $$;
