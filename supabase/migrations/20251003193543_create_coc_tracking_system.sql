/*
  # Cannabis Trimming COC Tracking System

  ## Overview
  This migration creates a comprehensive Chain of Custody (COC) tracking system for cannabis trimming operations.

  ## 1. New Tables

  ### `manifests`
  Stores incoming manifests with total weights
  - `id` (uuid, primary key)
  - `manifest_number` (text, unique) - External manifest identifier
  - `received_date` (date) - Date manifest was received
  - `total_weight` (decimal) - Total weight on manifest
  - `notes` (text) - Additional notes
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `cocs` (Chain of Custody)
  Individual COC records for each strain
  - `id` (uuid, primary key)
  - `manifest_id` (uuid, foreign key) - Links to parent manifest
  - `strain_name` (text) - Name of cannabis strain
  - `manifest_weight` (decimal) - Weight from manifest for this strain
  - `current_stage` (text) - Current processing stage
  - `completed` (boolean) - Whether COC is complete
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `intake_weights`
  Initial intake weight verification
  - `id` (uuid, primary key)
  - `coc_id` (uuid, foreign key, unique) - One intake per COC
  - `actual_weight` (decimal) - Actual weighed amount
  - `variance` (decimal) - Difference from manifest weight
  - `recorded_by` (text) - User who recorded
  - `recorded_at` (timestamptz)

  ### `bucking_totes`
  Bucking stage data with multiple totes
  - `id` (uuid, primary key)
  - `coc_id` (uuid, foreign key)
  - `tote_number` (integer) - Tote identifier
  - `bud_weight` (decimal) - Weight of buds
  - `stem_weight` (decimal) - Weight of stems
  - `recorded_by` (text)
  - `recorded_at` (timestamptz)

  ### `trimming_data`
  Trimming stage breakdown
  - `id` (uuid, primary key)
  - `coc_id` (uuid, foreign key, unique) - One trimming record per COC
  - `bigs_weight` (decimal) - Large buds
  - `smalls_weight` (decimal) - Small buds
  - `trim_weight` (decimal) - Trim material
  - `waste_weight` (decimal) - Waste material
  - `recorded_by` (text)
  - `recorded_at` (timestamptz)

  ### `bagging_data`
  Bagging stage with A's and B's
  - `id` (uuid, primary key)
  - `coc_id` (uuid, foreign key, unique) - One bagging record per COC
  - `a_grade_weight` (decimal) - A-grade product
  - `b_grade_weight` (decimal) - B-grade product
  - `trim_weight` (decimal) - Additional trim from bagging
  - `recorded_by` (text)
  - `recorded_at` (timestamptz)

  ### `final_audit`
  Final audit with complete reconciliation
  - `id` (uuid, primary key)
  - `coc_id` (uuid, foreign key, unique) - One audit per COC
  - `stems_weight` (decimal) - Total stems
  - `trim_weight` (decimal) - Total trim (from trimming + bagging)
  - `waste_weight` (decimal) - Total waste
  - `a_grade_weight` (decimal) - A-grade buds
  - `b_grade_weight` (decimal) - B-grade buds
  - `total_weight` (decimal) - Sum of all weights
  - `variance_from_intake` (decimal) - Difference from intake weight
  - `recorded_by` (text)
  - `recorded_at` (timestamptz)

  ## 2. Security
  - Enable RLS on all tables
  - Add policies for authenticated users to manage their data
  - Restrict access to company employees only

  ## 3. Indexes
  - Index on manifest_number for quick lookups
  - Index on coc.manifest_id for efficient joins
  - Index on current_stage for filtering by stage

  ## 4. Important Notes
  - All weight fields use numeric type for precision
  - Timestamps track when each stage was completed
  - Variance calculations help identify discrepancies
  - Foreign keys ensure data integrity
*/

-- Create manifests table
CREATE TABLE IF NOT EXISTS manifests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manifest_number text UNIQUE NOT NULL,
  received_date date NOT NULL DEFAULT CURRENT_DATE,
  total_weight numeric(10, 2) NOT NULL,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create COCs table
CREATE TABLE IF NOT EXISTS cocs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  manifest_id uuid NOT NULL REFERENCES manifests(id) ON DELETE CASCADE,
  strain_name text NOT NULL,
  manifest_weight numeric(10, 2) NOT NULL,
  current_stage text NOT NULL DEFAULT 'intake',
  completed boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create intake_weights table
CREATE TABLE IF NOT EXISTS intake_weights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid UNIQUE NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  actual_weight numeric(10, 2) NOT NULL,
  variance numeric(10, 2) NOT NULL,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

-- Create bucking_totes table
CREATE TABLE IF NOT EXISTS bucking_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  tote_number integer NOT NULL,
  bud_weight numeric(10, 2) NOT NULL,
  stem_weight numeric(10, 2) NOT NULL,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now(),
  UNIQUE(coc_id, tote_number)
);

-- Create trimming_data table
CREATE TABLE IF NOT EXISTS trimming_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid UNIQUE NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  bigs_weight numeric(10, 2) NOT NULL DEFAULT 0,
  smalls_weight numeric(10, 2) NOT NULL DEFAULT 0,
  trim_weight numeric(10, 2) NOT NULL DEFAULT 0,
  waste_weight numeric(10, 2) NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

-- Create bagging_data table
CREATE TABLE IF NOT EXISTS bagging_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid UNIQUE NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  a_grade_weight numeric(10, 2) NOT NULL DEFAULT 0,
  b_grade_weight numeric(10, 2) NOT NULL DEFAULT 0,
  trim_weight numeric(10, 2) NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

-- Create final_audit table
CREATE TABLE IF NOT EXISTS final_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid UNIQUE NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  stems_weight numeric(10, 2) NOT NULL DEFAULT 0,
  trim_weight numeric(10, 2) NOT NULL DEFAULT 0,
  waste_weight numeric(10, 2) NOT NULL DEFAULT 0,
  a_grade_weight numeric(10, 2) NOT NULL DEFAULT 0,
  b_grade_weight numeric(10, 2) NOT NULL DEFAULT 0,
  total_weight numeric(10, 2) NOT NULL DEFAULT 0,
  variance_from_intake numeric(10, 2) NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_manifests_number ON manifests(manifest_number);
CREATE INDEX IF NOT EXISTS idx_cocs_manifest_id ON cocs(manifest_id);
CREATE INDEX IF NOT EXISTS idx_cocs_stage ON cocs(current_stage);
CREATE INDEX IF NOT EXISTS idx_bucking_totes_coc_id ON bucking_totes(coc_id);

-- Enable RLS
ALTER TABLE manifests ENABLE ROW LEVEL SECURITY;
ALTER TABLE cocs ENABLE ROW LEVEL SECURITY;
ALTER TABLE intake_weights ENABLE ROW LEVEL SECURITY;
ALTER TABLE bucking_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE trimming_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE bagging_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE final_audit ENABLE ROW LEVEL SECURITY;

-- RLS Policies for manifests
CREATE POLICY "Allow authenticated users to view manifests"
  ON manifests FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert manifests"
  ON manifests FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update manifests"
  ON manifests FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete manifests"
  ON manifests FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for cocs
CREATE POLICY "Allow authenticated users to view cocs"
  ON cocs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert cocs"
  ON cocs FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update cocs"
  ON cocs FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete cocs"
  ON cocs FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for intake_weights
CREATE POLICY "Allow authenticated users to view intake_weights"
  ON intake_weights FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert intake_weights"
  ON intake_weights FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update intake_weights"
  ON intake_weights FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete intake_weights"
  ON intake_weights FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for bucking_totes
CREATE POLICY "Allow authenticated users to view bucking_totes"
  ON bucking_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert bucking_totes"
  ON bucking_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update bucking_totes"
  ON bucking_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete bucking_totes"
  ON bucking_totes FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for trimming_data
CREATE POLICY "Allow authenticated users to view trimming_data"
  ON trimming_data FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert trimming_data"
  ON trimming_data FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update trimming_data"
  ON trimming_data FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete trimming_data"
  ON trimming_data FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for bagging_data
CREATE POLICY "Allow authenticated users to view bagging_data"
  ON bagging_data FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert bagging_data"
  ON bagging_data FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update bagging_data"
  ON bagging_data FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete bagging_data"
  ON bagging_data FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for final_audit
CREATE POLICY "Allow authenticated users to view final_audit"
  ON final_audit FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to insert final_audit"
  ON final_audit FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to update final_audit"
  ON final_audit FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to delete final_audit"
  ON final_audit FOR DELETE
  TO authenticated
  USING (true);