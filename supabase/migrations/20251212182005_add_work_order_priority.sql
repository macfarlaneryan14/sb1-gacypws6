/*
  # Add Work Order Priority System

  1. Changes
    - Add `priority` column to work_orders table
      - Integer field to track manual queue ordering
      - Lower numbers = higher priority
      - NULL values use automatic date-based sorting
  
  2. Notes
    - Allows users to manually reorder work orders in the production queue
    - Priority overrides due date when set
    - Easy to reset by setting to NULL
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'work_orders' AND column_name = 'priority'
  ) THEN
    ALTER TABLE work_orders ADD COLUMN priority integer;
  END IF;
END $$;

COMMENT ON COLUMN work_orders.priority IS 'Manual priority for production queue ordering. Lower numbers = higher priority. NULL uses automatic date-based sorting.';