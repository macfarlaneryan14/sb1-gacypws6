/*
  # Update Sales Orders with Rate Information

  1. Changes
    - Add `sales_order_number` column with auto-generated values (SA1, SA2, etc.)
    - Add rate columns for each service (Transportation, Drying, Bucking, Machine Trim, Hand Trim, Bagging)
    - Each service has a rate amount and rate type (per_finished_lb or per_wet_lb)
    
  2. Security
    - Maintain existing RLS policies
*/

-- Add sales_order_number column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales_orders' AND column_name = 'sales_order_number'
  ) THEN
    -- Add column without unique constraint first
    ALTER TABLE sales_orders ADD COLUMN sales_order_number text;
    
    -- Generate SA numbers for existing records
    WITH numbered_orders AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY created_at) as row_num
      FROM sales_orders
    )
    UPDATE sales_orders
    SET sales_order_number = 'SA' || numbered_orders.row_num
    FROM numbered_orders
    WHERE sales_orders.id = numbered_orders.id;
    
    -- Make it NOT NULL and UNIQUE
    ALTER TABLE sales_orders ALTER COLUMN sales_order_number SET NOT NULL;
    ALTER TABLE sales_orders ADD CONSTRAINT sales_orders_sales_order_number_key UNIQUE (sales_order_number);
  END IF;
END $$;

-- Add rate columns for Transportation
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales_orders' AND column_name = 'transportation_rate'
  ) THEN
    ALTER TABLE sales_orders ADD COLUMN transportation_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN transportation_rate_type text CHECK (transportation_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
END $$;

-- Add rate columns for Drying
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales_orders' AND column_name = 'drying_rate'
  ) THEN
    ALTER TABLE sales_orders ADD COLUMN drying_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN drying_rate_type text CHECK (drying_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
END $$;

-- Add rate columns for Bucking
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales_orders' AND column_name = 'bucking_rate'
  ) THEN
    ALTER TABLE sales_orders ADD COLUMN bucking_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN bucking_rate_type text CHECK (bucking_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
END $$;

-- Add rate columns for Machine Trim
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales_orders' AND column_name = 'machine_trim_rate'
  ) THEN
    ALTER TABLE sales_orders ADD COLUMN machine_trim_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN machine_trim_rate_type text CHECK (machine_trim_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
END $$;

-- Add rate columns for Hand Trim
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales_orders' AND column_name = 'hand_trim_rate'
  ) THEN
    ALTER TABLE sales_orders ADD COLUMN hand_trim_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN hand_trim_rate_type text CHECK (hand_trim_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
END $$;

-- Add rate columns for Bagging
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales_orders' AND column_name = 'bagging_rate'
  ) THEN
    ALTER TABLE sales_orders ADD COLUMN bagging_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN bagging_rate_type text CHECK (bagging_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
END $$;

-- Add sales_order_id to manifests table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'manifests' AND column_name = 'sales_order_id'
  ) THEN
    ALTER TABLE manifests ADD COLUMN sales_order_id uuid REFERENCES sales_orders(id);
  END IF;
END $$;

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_sales_orders_number ON sales_orders(sales_order_number);
CREATE INDEX IF NOT EXISTS idx_manifests_sales_order ON manifests(sales_order_id);