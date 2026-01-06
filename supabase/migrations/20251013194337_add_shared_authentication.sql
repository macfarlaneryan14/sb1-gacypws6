/*
  # Add Authentication with Shared Data Access

  1. Security Changes
    - Update RLS policies on all tables to require authentication
    - Allow all authenticated users to read, insert, update, and delete all records
    - This creates a shared workspace where all team members can access all data
  
  2. Tables Affected
    - cocs: All authenticated users can access all COCs
    - work_orders: All authenticated users can access all work orders
    - manifests: All authenticated users can access all manifests
    - intake_weights: All authenticated users can access all intake weights
    - bucking_totes: All authenticated users can access all bucking totes
    - trimming_data: All authenticated users can access all trimming data
    - trimming_totes: All authenticated users can access all trimming totes
    - bagging_data: All authenticated users can access all bagging data
    - bagging_totes: All authenticated users can access all bagging totes
    - final_audit: All authenticated users can access all final audit data
  
  3. Important Notes
    - Users MUST be logged in to access any data
    - Once logged in, users can see and modify ALL data (shared team workspace)
    - No data isolation between users - this is intentional for team collaboration
*/

-- Drop existing policies if any
DROP POLICY IF EXISTS "Anyone can read cocs" ON cocs;
DROP POLICY IF EXISTS "Anyone can insert cocs" ON cocs;
DROP POLICY IF EXISTS "Anyone can update cocs" ON cocs;
DROP POLICY IF EXISTS "Anyone can delete cocs" ON cocs;

DROP POLICY IF EXISTS "Anyone can read work_orders" ON work_orders;
DROP POLICY IF EXISTS "Anyone can insert work_orders" ON work_orders;
DROP POLICY IF EXISTS "Anyone can update work_orders" ON work_orders;
DROP POLICY IF EXISTS "Anyone can delete work_orders" ON work_orders;

DROP POLICY IF EXISTS "Anyone can read manifests" ON manifests;
DROP POLICY IF EXISTS "Anyone can insert manifests" ON manifests;
DROP POLICY IF EXISTS "Anyone can update manifests" ON manifests;
DROP POLICY IF EXISTS "Anyone can delete manifests" ON manifests;

-- COCs: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all cocs"
  ON cocs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert cocs"
  ON cocs FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update cocs"
  ON cocs FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete cocs"
  ON cocs FOR DELETE
  TO authenticated
  USING (true);

-- Work Orders: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all work_orders"
  ON work_orders FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert work_orders"
  ON work_orders FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update work_orders"
  ON work_orders FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete work_orders"
  ON work_orders FOR DELETE
  TO authenticated
  USING (true);

-- Manifests: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all manifests"
  ON manifests FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert manifests"
  ON manifests FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update manifests"
  ON manifests FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete manifests"
  ON manifests FOR DELETE
  TO authenticated
  USING (true);

-- Intake Weights: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all intake_weights"
  ON intake_weights FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert intake_weights"
  ON intake_weights FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update intake_weights"
  ON intake_weights FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete intake_weights"
  ON intake_weights FOR DELETE
  TO authenticated
  USING (true);

-- Bucking Totes: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all bucking_totes"
  ON bucking_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert bucking_totes"
  ON bucking_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update bucking_totes"
  ON bucking_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete bucking_totes"
  ON bucking_totes FOR DELETE
  TO authenticated
  USING (true);

-- Trimming Data: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all trimming_data"
  ON trimming_data FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert trimming_data"
  ON trimming_data FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update trimming_data"
  ON trimming_data FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete trimming_data"
  ON trimming_data FOR DELETE
  TO authenticated
  USING (true);

-- Trimming Totes: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all trimming_totes"
  ON trimming_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert trimming_totes"
  ON trimming_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update trimming_totes"
  ON trimming_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete trimming_totes"
  ON trimming_totes FOR DELETE
  TO authenticated
  USING (true);

-- Bagging Data: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all bagging_data"
  ON bagging_data FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert bagging_data"
  ON bagging_data FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update bagging_data"
  ON bagging_data FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete bagging_data"
  ON bagging_data FOR DELETE
  TO authenticated
  USING (true);

-- Bagging Totes: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all bagging_totes"
  ON bagging_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert bagging_totes"
  ON bagging_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update bagging_totes"
  ON bagging_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete bagging_totes"
  ON bagging_totes FOR DELETE
  TO authenticated
  USING (true);

-- Final Audit: Authenticated users can access all data
CREATE POLICY "Authenticated users can read all final_audit"
  ON final_audit FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert final_audit"
  ON final_audit FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update final_audit"
  ON final_audit FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete final_audit"
  ON final_audit FOR DELETE
  TO authenticated
  USING (true);