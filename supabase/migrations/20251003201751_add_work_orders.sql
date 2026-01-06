/*
  # Add Work Orders System

  ## Overview
  Adds work order functionality to group multiple manifests together under a single work order.

  ## 1. New Tables
    - `work_orders`
      - `id` (uuid, primary key) - Unique identifier
      - `name` (text, unique) - Work order name/number
      - `created_by` (uuid) - User who created the work order
      - `created_at` (timestamptz) - Creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp
      - `completed` (boolean) - Whether all manifests in the work order are completed

  ## 2. Changes to manifests table
    - Add `work_order_id` column to link manifests to work orders

  ## 3. Security
    - Enable RLS on work_orders table
    - Add policies for authenticated users to manage their work orders

  ## 4. Notes
    - Multiple manifests can belong to the same work order
    - Work orders can be created when uploading manifests
    - If a work order name matches an existing one, manifests are added to that work order
*/

-- Create work_orders table
CREATE TABLE IF NOT EXISTS work_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  completed boolean DEFAULT false
);

-- Add work_order_id to manifests table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'manifests' AND column_name = 'work_order_id'
  ) THEN
    ALTER TABLE manifests ADD COLUMN work_order_id uuid REFERENCES work_orders(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Enable RLS on work_orders
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;

-- Policies for work_orders
CREATE POLICY "Users can view their own work orders"
  ON work_orders FOR SELECT
  TO authenticated
  USING (auth.uid() = created_by);

CREATE POLICY "Users can create work orders"
  ON work_orders FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update their own work orders"
  ON work_orders FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can delete their own work orders"
  ON work_orders FOR DELETE
  TO authenticated
  USING (auth.uid() = created_by);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_manifests_work_order_id ON manifests(work_order_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_name ON work_orders(name);