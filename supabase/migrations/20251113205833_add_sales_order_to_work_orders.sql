/*
  # Add Sales Order Link to Work Orders

  1. Changes
    - Add `sales_order_id` column to `work_orders` table to link work orders to sales orders
    - This allows existing work orders to be tied to sales orders for pricing tracking

  2. Security
    - Maintain existing RLS policies
*/

-- Add sales_order_id to work_orders table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_orders' AND column_name = 'sales_order_id'
  ) THEN
    ALTER TABLE work_orders ADD COLUMN sales_order_id uuid REFERENCES sales_orders(id);
  END IF;
END $$;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_work_orders_sales_order ON work_orders(sales_order_id);