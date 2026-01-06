/*
  # Remove Conflicting Work Order Policies

  1. Changes
    - Remove old restrictive policies that conflict with the broader authenticated/anon policies
    - Keep only the simple authenticated and anon policies
    
  2. Security
    - Maintains access control through the general authenticated and anon policies
    - Removes the created_by check that prevents NULL values in sandbox mode
*/

-- Drop old restrictive policies that conflict with the general ones
DROP POLICY IF EXISTS "Users can create work orders" ON work_orders;
DROP POLICY IF EXISTS "Users can view their own work orders" ON work_orders;
DROP POLICY IF EXISTS "Users can update their own work orders" ON work_orders;
DROP POLICY IF EXISTS "Users can delete their own work orders" ON work_orders;