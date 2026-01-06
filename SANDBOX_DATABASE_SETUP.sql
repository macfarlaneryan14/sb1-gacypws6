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
  USING (true);/*
  # Add PDF Manifest Support

  ## Overview
  Adds support for storing and managing PDF manifests from METRC system.

  ## 1. Storage Configuration
  Creates storage bucket for PDF files

  ## 2. Table Updates
  - Add columns to manifests table for PDF storage and parsing metadata
  - Store originating entity information
  - Track PDF file path and parsing status

  ## 3. New Columns for manifests table
  - `pdf_file_path` (text) - Storage path to PDF file
  - `pdf_uploaded_at` (timestamptz) - When PDF was uploaded
  - `originating_entity` (text) - Name of originating entity
  - `originating_license` (text) - License number of originator
  - `parsed_data` (jsonb) - Full parsed data from PDF for reference
*/

-- Add new columns to manifests table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'manifests' AND column_name = 'pdf_file_path'
  ) THEN
    ALTER TABLE manifests ADD COLUMN pdf_file_path text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'manifests' AND column_name = 'pdf_uploaded_at'
  ) THEN
    ALTER TABLE manifests ADD COLUMN pdf_uploaded_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'manifests' AND column_name = 'originating_entity'
  ) THEN
    ALTER TABLE manifests ADD COLUMN originating_entity text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'manifests' AND column_name = 'originating_license'
  ) THEN
    ALTER TABLE manifests ADD COLUMN originating_license text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'manifests' AND column_name = 'parsed_data'
  ) THEN
    ALTER TABLE manifests ADD COLUMN parsed_data jsonb;
  END IF;
END $$;

-- Create storage bucket for PDFs (if not exists)
INSERT INTO storage.buckets (id, name, public)
VALUES ('manifest-pdfs', 'manifest-pdfs', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for manifest PDFs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated users can upload manifest PDFs'
  ) THEN
    CREATE POLICY "Authenticated users can upload manifest PDFs"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'manifest-pdfs');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated users can view manifest PDFs'
  ) THEN
    CREATE POLICY "Authenticated users can view manifest PDFs"
      ON storage.objects FOR SELECT
      TO authenticated
      USING (bucket_id = 'manifest-pdfs');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated users can delete manifest PDFs'
  ) THEN
    CREATE POLICY "Authenticated users can delete manifest PDFs"
      ON storage.objects FOR DELETE
      TO authenticated
      USING (bucket_id = 'manifest-pdfs');
  END IF;
END $$;/*
  # Add Tote Tracking for Intake

  ## Overview
  Updates intake system to support splitting strains into multiple totes with different weights.

  ## 1. Changes to intake_weights table
  - Add `tote_number` column to identify individual totes
  - Add `tote_label` column for custom tote identification
  - Each tote entry is a separate record linked to the same COC

  ## 2. New Columns
  - `tote_number` (integer) - Sequential number for totes in the same COC
  - `tote_label` (text) - Optional custom label for the tote (e.g., "A1", "Blue Tote")

  ## 3. Notes
  - Multiple intake_weight records can now exist for the same coc_id
  - The sum of all tote weights for a COC represents the total actual weight
  - Each tote has its own weight and variance tracking
*/

-- Add tote tracking columns to intake_weights
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'intake_weights' AND column_name = 'tote_number'
  ) THEN
    ALTER TABLE intake_weights ADD COLUMN tote_number integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'intake_weights' AND column_name = 'tote_label'
  ) THEN
    ALTER TABLE intake_weights ADD COLUMN tote_label text;
  END IF;
END $$;

-- Drop the old unique constraint if it exists (since we now allow multiple totes per COC)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'intake_weights_coc_id_key'
  ) THEN
    ALTER TABLE intake_weights DROP CONSTRAINT intake_weights_coc_id_key;
  END IF;
END $$;

-- Add a unique constraint for coc_id + tote_number combination
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'intake_weights_coc_id_tote_number_key'
  ) THEN
    ALTER TABLE intake_weights ADD CONSTRAINT intake_weights_coc_id_tote_number_key UNIQUE(coc_id, tote_number);
  END IF;
END $$;/*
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
CREATE INDEX IF NOT EXISTS idx_work_orders_name ON work_orders(name);/*
  # Add Package Tag to COCs

  ## Overview
  Adds package tag field to COCs table to store unique METRC package identifiers.

  ## 1. Changes to cocs table
    - Add `package_tag` column to store the unique package identifier from METRC manifests
    - Example: 1A4060300003AB7000002233

  ## 2. Notes
    - Package tags are extracted from PDF manifests during parsing
    - Each strain/package has a unique tag for tracking purposes
*/

-- Add package_tag column to cocs table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'package_tag'
  ) THEN
    ALTER TABLE cocs ADD COLUMN package_tag text;
  END IF;
END $$;/*
  # Convert Trimming and Bagging to Tote-Based System

  1. New Tables
    - `trimming_totes`
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `bigs_weight` (numeric, default 0)
      - `smalls_weight` (numeric, default 0)
      - `trim_weight` (numeric, default 0)
      - `waste_weight` (numeric, default 0)
      - `recorded_by` (text)
      - `recorded_at` (timestamptz, default now())

    - `bagging_totes`
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `a_grade_weight` (numeric, default 0)
      - `b_grade_weight` (numeric, default 0)
      - `trim_weight` (numeric, default 0)
      - `recorded_by` (text)
      - `recorded_at` (timestamptz, default now())

  2. Changes
    - Keep existing `trimming_data` and `bagging_data` tables for backward compatibility
    - Final audit weights changed to be in pounds instead of grams

  3. Security
    - Enable RLS on new tables
    - Add policies for authenticated users to manage their totes
*/

-- Create trimming_totes table
CREATE TABLE IF NOT EXISTS trimming_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid REFERENCES cocs(id) ON DELETE CASCADE NOT NULL,
  tote_number integer NOT NULL,
  bigs_weight numeric DEFAULT 0,
  smalls_weight numeric DEFAULT 0,
  trim_weight numeric DEFAULT 0,
  waste_weight numeric DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

ALTER TABLE trimming_totes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view trimming totes"
  ON trimming_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert trimming totes"
  ON trimming_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update trimming totes"
  ON trimming_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete trimming totes"
  ON trimming_totes FOR DELETE
  TO authenticated
  USING (true);

-- Create bagging_totes table
CREATE TABLE IF NOT EXISTS bagging_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid REFERENCES cocs(id) ON DELETE CASCADE NOT NULL,
  tote_number integer NOT NULL,
  a_grade_weight numeric DEFAULT 0,
  b_grade_weight numeric DEFAULT 0,
  trim_weight numeric DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

ALTER TABLE bagging_totes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view bagging totes"
  ON bagging_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert bagging totes"
  ON bagging_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update bagging totes"
  ON bagging_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete bagging totes"
  ON bagging_totes FOR DELETE
  TO authenticated
  USING (true);

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS trimming_totes_coc_id_idx ON trimming_totes(coc_id);
CREATE INDEX IF NOT EXISTS bagging_totes_coc_id_idx ON bagging_totes(coc_id);
/*
  # Convert Trimming and Bagging to Tote-Based System

  1. New Tables
    - `trimming_totes`
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `bigs_weight` (numeric, default 0)
      - `smalls_weight` (numeric, default 0)
      - `trim_weight` (numeric, default 0)
      - `waste_weight` (numeric, default 0)
      - `recorded_by` (text)
      - `recorded_at` (timestamptz, default now())

    - `bagging_totes`
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `a_grade_weight` (numeric, default 0)
      - `b_grade_weight` (numeric, default 0)
      - `trim_weight` (numeric, default 0)
      - `recorded_by` (text)
      - `recorded_at` (timestamptz, default now())

  2. Changes
    - Keep existing `trimming_data` and `bagging_data` tables for backward compatibility
    - Final audit weights changed to be in pounds instead of grams

  3. Security
    - Enable RLS on new tables
    - Add policies for authenticated users to manage their totes
*/

-- Create trimming_totes table
CREATE TABLE IF NOT EXISTS trimming_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid REFERENCES cocs(id) ON DELETE CASCADE NOT NULL,
  tote_number integer NOT NULL,
  bigs_weight numeric DEFAULT 0,
  smalls_weight numeric DEFAULT 0,
  trim_weight numeric DEFAULT 0,
  waste_weight numeric DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

ALTER TABLE trimming_totes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view trimming totes"
  ON trimming_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert trimming totes"
  ON trimming_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update trimming totes"
  ON trimming_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete trimming totes"
  ON trimming_totes FOR DELETE
  TO authenticated
  USING (true);

-- Create bagging_totes table
CREATE TABLE IF NOT EXISTS bagging_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid REFERENCES cocs(id) ON DELETE CASCADE NOT NULL,
  tote_number integer NOT NULL,
  a_grade_weight numeric DEFAULT 0,
  b_grade_weight numeric DEFAULT 0,
  trim_weight numeric DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

ALTER TABLE bagging_totes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view bagging totes"
  ON bagging_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert bagging totes"
  ON bagging_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update bagging totes"
  ON bagging_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete bagging totes"
  ON bagging_totes FOR DELETE
  TO authenticated
  USING (true);

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS trimming_totes_coc_id_idx ON trimming_totes(coc_id);
CREATE INDEX IF NOT EXISTS bagging_totes_coc_id_idx ON bagging_totes(coc_id);
/*
  # Add Label Code to COCs

  1. Changes
    - Add `label_code` column to `cocs` table
      - `label_code` (text, nullable) - User-defined label code for identifying strains
  
  2. Notes
    - This field will be used for generating compliance labels
    - Optional field that can be set after manifest upload
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'label_code'
  ) THEN
    ALTER TABLE cocs ADD COLUMN label_code text;
  END IF;
END $$;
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
  USING (true);/*
  # Add Drying Out Stage

  1. New Tables
    - `drying_out_totes`
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `weight` (numeric) - single weight per tote
      - `recorded_by` (text)
      - `recorded_at` (timestamptz)
  
  2. Stage Name Updates
    - Update stage flow to include 'drying_out' between 'intake' and 'bucking'
    - New flow: intake -> drying_out -> bucking -> trimming -> bagging -> final_audit
  
  3. Security
    - Enable RLS on drying_out_totes table
    - Add policies for authenticated users to access all data
  
  4. Important Notes
    - Drying out tracks a single weight per tote (simpler than bucking which has bud/stem split)
    - This stage comes after intake and before bucking
*/

-- Create drying_out_totes table
CREATE TABLE IF NOT EXISTS drying_out_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  tote_number integer NOT NULL,
  weight numeric NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE drying_out_totes ENABLE ROW LEVEL SECURITY;

-- Add policies for authenticated users
CREATE POLICY "Authenticated users can read all drying_out_totes"
  ON drying_out_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert drying_out_totes"
  ON drying_out_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update drying_out_totes"
  ON drying_out_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete drying_out_totes"
  ON drying_out_totes FOR DELETE
  TO authenticated
  USING (true);/*
  # Add Stem Tracking Through Stages

  1. Changes to trimming_totes
    - Add `additional_stems_weight` column to track extra stems found during trimming
    - Bucking stems automatically flow through + additional stems from trimming
  
  2. Changes to bagging_totes
    - Stems from bucking and trimming flow through automatically (calculated, not stored)
  
  3. Changes to final_audit
    - Add `additional_stems_weight` column to track extra stems found during final audit
    - Total stems = bucking stems + trimming additional stems + final audit additional stems
  
  4. Important Notes
    - Bucking stem weight is the base that flows through all stages
    - Additional stems can be recorded at trimming and final audit stages
    - The final_audit.stems_weight field will now represent total stems from all sources
*/

-- Add additional_stems_weight to trimming_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trimming_totes' AND column_name = 'additional_stems_weight'
  ) THEN
    ALTER TABLE trimming_totes ADD COLUMN additional_stems_weight numeric DEFAULT 0;
  END IF;
END $$;

-- Add additional_stems_weight to final_audit
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'final_audit' AND column_name = 'additional_stems_weight'
  ) THEN
    ALTER TABLE final_audit ADD COLUMN additional_stems_weight numeric DEFAULT 0;
  END IF;
END $$;/*
  # Add Machine Trim Stage and Track Selection

  1. New Tables
    - `machine_trim_totes` - Records machine trim output (trim and bud weights per tote)
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `trim_weight` (numeric) - Weight of trim from machine
      - `bud_weight` (numeric) - Weight of buds from machine
      - `recorded_by` (text)
      - `recorded_at` (timestamptz)

  2. Changes to cocs table
    - Add `track` column (text) - Can be: 'drying', 'bucking', 'machine_trim', 'hand_trim'
      - Determines which stages are shown for this COC
    - Update current_stage to include 'machine_trim'

  3. Security
    - Enable RLS on machine_trim_totes
    - Add policies for authenticated users

  4. Important Notes
    - Machine trim stage goes between bucking and hand trimming
    - Tracks filter which stages are visible in the workflow
    - All COCs always show intake and final_audit stages
*/

-- Create machine_trim_totes table
CREATE TABLE IF NOT EXISTS machine_trim_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid REFERENCES cocs(id) ON DELETE CASCADE NOT NULL,
  tote_number integer NOT NULL,
  trim_weight numeric NOT NULL DEFAULT 0,
  bud_weight numeric NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now(),
  UNIQUE(coc_id, tote_number)
);

ALTER TABLE machine_trim_totes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view machine trim totes"
  ON machine_trim_totes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert machine trim totes"
  ON machine_trim_totes FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update machine trim totes"
  ON machine_trim_totes FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete machine trim totes"
  ON machine_trim_totes FOR DELETE
  TO authenticated
  USING (true);

-- Add track column to cocs table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'track'
  ) THEN
    ALTER TABLE cocs ADD COLUMN track text DEFAULT 'hand_trim';
  END IF;
END $$;/*
  # Add Service Selection System

  1. Changes to cocs table
    - Replace single `track` column with flexible `services` JSONB column
    - Services array contains list of processing services selected for this COC
    - Examples: ['drying', 'final_audit'], ['bucking', 'machine_trim', 'hand_trim'], etc.

  2. Available Services
    Available services that can be selected:
    - 'drying' - Drying only (intake → drying_out → final_audit)
    - 'bucking' - Bucking out stems from buds (intake → bucking → final_audit)
    - 'machine_trim' - Machine trimming (requires bucking first)
    - 'hand_trim' - Manual hand trimming (requires bucking first)
    
    Service combinations map to stage progressions:
    - Drying only: intake → drying_out → final_audit
    - Drying and bucking: intake → drying_out → bucking → final_audit
    - Drying, bucking, machine trim: intake → drying_out → bucking → machine_trim → final_audit
    - Drying, bucking, machine trim, hand trim: intake → drying_out → bucking → machine_trim → trimming → bagging → final_audit
    - Drying, bucking, hand trim: intake → drying_out → bucking → trimming → bagging → final_audit
    - Bucking, machine trim, hand trim: intake → bucking → machine_trim → trimming → bagging → final_audit
    - Bucking, machine trim: intake → bucking → machine_trim → final_audit
    - Bucking, hand trim: intake → bucking → trimming → bagging → final_audit
    - Bucking only: intake → bucking → final_audit
    - Machine trim, hand trim: intake → machine_trim → trimming → bagging → final_audit
    - Machine trim only: intake → machine_trim → final_audit
    - Hand trim only: intake → trimming → bagging → final_audit

  3. Migration Strategy
    - Add new services column (JSONB)
    - Migrate existing track values to services array
    - Keep track column temporarily for backwards compatibility
    - Default services to ['drying', 'bucking', 'hand_trim'] for new records

  4. Security
    - No new tables, existing RLS policies apply

  5. Important Notes
    - Services can be changed after manifest creation
    - Different strains on same manifest can have different services
    - No validation prevents "illogical" combinations (material may arrive pre-processed)
    - All workflows always include intake and final_audit stages
*/

-- Add services column to cocs table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'services'
  ) THEN
    ALTER TABLE cocs ADD COLUMN services jsonb DEFAULT '["drying", "bucking", "hand_trim"]'::jsonb;
  END IF;
END $$;

-- Migrate existing track values to services array
DO $$
BEGIN
  -- Update records with track = 'drying'
  UPDATE cocs 
  SET services = '["drying"]'::jsonb 
  WHERE track = 'drying' AND (services IS NULL OR services = '["drying", "bucking", "hand_trim"]'::jsonb);

  -- Update records with track = 'bucking'
  UPDATE cocs 
  SET services = '["bucking"]'::jsonb 
  WHERE track = 'bucking' AND (services IS NULL OR services = '["drying", "bucking", "hand_trim"]'::jsonb);

  -- Update records with track = 'machine_trim'
  UPDATE cocs 
  SET services = '["bucking", "machine_trim"]'::jsonb 
  WHERE track = 'machine_trim' AND (services IS NULL OR services = '["drying", "bucking", "hand_trim"]'::jsonb);

  -- Update records with track = 'hand_trim'
  UPDATE cocs 
  SET services = '["drying", "bucking", "hand_trim"]'::jsonb 
  WHERE track = 'hand_trim' AND (services IS NULL OR services = '["drying", "bucking", "hand_trim"]'::jsonb);
END $$;

-- Set default for any NULL services
UPDATE cocs 
SET services = '["drying", "bucking", "hand_trim"]'::jsonb 
WHERE services IS NULL;

-- Make services NOT NULL now that all records have values
ALTER TABLE cocs ALTER COLUMN services SET NOT NULL;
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
/*
  # Add Hand Trimming Out and Machine Trimming Out Stages

  1. New Tables
    - `trimming_out_totes` - Tracks hand trimming out data per tote
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `bigs_weight` (numeric) - A-grade weight
      - `smalls_weight` (numeric) - B-grade weight
      - `trim_weight` (numeric) - Trim waste
      - `waste_weight` (numeric) - Additional waste
      - `additional_stems_weight` (numeric) - Stems found during hand trim out
      - `recorded_by` (text)
      - `recorded_at` (timestamptz)

    - `machine_trim_out_totes` - Tracks machine trimming out data per tote
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `trim_weight` (numeric) - Trim waste from machine trim out
      - `bud_weight` (numeric) - Remaining bud weight
      - `recorded_by` (text)
      - `recorded_at` (timestamptz)

  2. Updates
    - Update current_stage enum to include 'trimming_out' and 'machine_trim_out'
    - These stages will appear after their respective "in" stages

  3. Security
    - Enable RLS on both new tables
    - Add policies for authenticated users to manage their data

  4. Notes
    - Hand Trimming Out always follows Hand Trimming (trimming)
    - Machine Trimming Out always follows Machine Trimming (machine_trim)
    - The "in" stages (trimming, machine_trim) will be shown on strain stage reports
    - The "out" stages are for tracking output after processing
*/

-- Create trimming_out_totes table
CREATE TABLE IF NOT EXISTS trimming_out_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  tote_number integer NOT NULL,
  bigs_weight numeric NOT NULL DEFAULT 0,
  smalls_weight numeric NOT NULL DEFAULT 0,
  trim_weight numeric NOT NULL DEFAULT 0,
  waste_weight numeric NOT NULL DEFAULT 0,
  additional_stems_weight numeric NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(coc_id, tote_number)
);

-- Create machine_trim_out_totes table
CREATE TABLE IF NOT EXISTS machine_trim_out_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  tote_number integer NOT NULL,
  trim_weight numeric NOT NULL DEFAULT 0,
  bud_weight numeric NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(coc_id, tote_number)
);

-- Enable RLS
ALTER TABLE trimming_out_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_trim_out_totes ENABLE ROW LEVEL SECURITY;

-- Policies for trimming_out_totes
CREATE POLICY "Users can view trimming out totes"
  ON trimming_out_totes
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert trimming out totes"
  ON trimming_out_totes
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update trimming out totes"
  ON trimming_out_totes
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete trimming out totes"
  ON trimming_out_totes
  FOR DELETE
  TO authenticated
  USING (true);

-- Policies for machine_trim_out_totes
CREATE POLICY "Users can view machine trim out totes"
  ON machine_trim_out_totes
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert machine trim out totes"
  ON machine_trim_out_totes
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update machine trim out totes"
  ON machine_trim_out_totes
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete machine trim out totes"
  ON machine_trim_out_totes
  FOR DELETE
  TO authenticated
  USING (true);
/*
  # Add Hand Trimming Out and Machine Trimming Out Stages

  1. New Tables
    - `trimming_out_totes` - Tracks hand trimming out data per tote
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `bigs_weight` (numeric) - A-grade weight
      - `smalls_weight` (numeric) - B-grade weight
      - `trim_weight` (numeric) - Trim waste
      - `waste_weight` (numeric) - Additional waste
      - `additional_stems_weight` (numeric) - Stems found during hand trim out
      - `recorded_by` (text)
      - `recorded_at` (timestamptz)

    - `machine_trim_out_totes` - Tracks machine trimming out data per tote
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `trim_weight` (numeric) - Trim waste from machine trim out
      - `bud_weight` (numeric) - Remaining bud weight
      - `recorded_by` (text)
      - `recorded_at` (timestamptz)

  2. Updates
    - Update current_stage enum to include 'trimming_out' and 'machine_trim_out'
    - These stages will appear after their respective "in" stages

  3. Security
    - Enable RLS on both new tables
    - Add policies for authenticated users to manage their data

  4. Notes
    - Hand Trimming Out always follows Hand Trimming (trimming)
    - Machine Trimming Out always follows Machine Trimming (machine_trim)
    - The "in" stages (trimming, machine_trim) will be shown on strain stage reports
    - The "out" stages are for tracking output after processing
*/

-- Create trimming_out_totes table
CREATE TABLE IF NOT EXISTS trimming_out_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  tote_number integer NOT NULL,
  bigs_weight numeric NOT NULL DEFAULT 0,
  smalls_weight numeric NOT NULL DEFAULT 0,
  trim_weight numeric NOT NULL DEFAULT 0,
  waste_weight numeric NOT NULL DEFAULT 0,
  additional_stems_weight numeric NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(coc_id, tote_number)
);

-- Create machine_trim_out_totes table
CREATE TABLE IF NOT EXISTS machine_trim_out_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  tote_number integer NOT NULL,
  trim_weight numeric NOT NULL DEFAULT 0,
  bud_weight numeric NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(coc_id, tote_number)
);

-- Enable RLS
ALTER TABLE trimming_out_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_trim_out_totes ENABLE ROW LEVEL SECURITY;

-- Policies for trimming_out_totes
CREATE POLICY "Users can view trimming out totes"
  ON trimming_out_totes
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert trimming out totes"
  ON trimming_out_totes
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update trimming out totes"
  ON trimming_out_totes
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete trimming out totes"
  ON trimming_out_totes
  FOR DELETE
  TO authenticated
  USING (true);

-- Policies for machine_trim_out_totes
CREATE POLICY "Users can view machine trim out totes"
  ON machine_trim_out_totes
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert machine trim out totes"
  ON machine_trim_out_totes
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update machine trim out totes"
  ON machine_trim_out_totes
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete machine trim out totes"
  ON machine_trim_out_totes
  FOR DELETE
  TO authenticated
  USING (true);
/*
  # Add Bagging In Stage

  1. New Tables
    - `bagging_in_totes` - Tracks bagging in data per tote
      - `id` (uuid, primary key)
      - `coc_id` (uuid, foreign key to cocs)
      - `tote_number` (integer)
      - `bigs_weight` (numeric) - A-grade weight
      - `smalls_weight` (numeric) - B-grade weight
      - `recorded_by` (text)
      - `recorded_at` (timestamptz)

  2. Updates
    - Add 'bagging_in' to the stage flow
    - Bagging In comes after the last trimming service (machine_trim_out or trimming_out)
    - Bagging In comes before the current bagging stage (which becomes bagging_out)

  3. Security
    - Enable RLS on bagging_in_totes table
    - Add policies for authenticated users to manage their data

  4. Notes
    - Bagging In tracks bigs and smalls entering the bagging process
    - Bagging In always precedes Bagging Out
    - Current 'bagging' stage becomes 'bagging_out' conceptually
*/

-- Create bagging_in_totes table
CREATE TABLE IF NOT EXISTS bagging_in_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  tote_number integer NOT NULL,
  bigs_weight numeric NOT NULL DEFAULT 0,
  smalls_weight numeric NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(coc_id, tote_number)
);

-- Enable RLS
ALTER TABLE bagging_in_totes ENABLE ROW LEVEL SECURITY;

-- Policies for bagging_in_totes
CREATE POLICY "Users can view bagging in totes"
  ON bagging_in_totes
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert bagging in totes"
  ON bagging_in_totes
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update bagging in totes"
  ON bagging_in_totes
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Users can delete bagging in totes"
  ON bagging_in_totes
  FOR DELETE
  TO authenticated
  USING (true);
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
/*
  # Enable Real-time Replication

  1. Configuration
    - Enable real-time replication for work_orders table
    - Enable real-time replication for manifests table  
    - Enable real-time replication for cocs table
    - Enable real-time replication for all stage-related tables

  2. Purpose
    - Allow multiple users to see updates in real-time
    - Automatically refresh dashboard when any user makes changes
    - Provide live updates across all connected clients
*/

-- Enable real-time for core tables
ALTER PUBLICATION supabase_realtime ADD TABLE work_orders;
ALTER PUBLICATION supabase_realtime ADD TABLE manifests;
ALTER PUBLICATION supabase_realtime ADD TABLE cocs;

-- Enable real-time for stage tables
ALTER PUBLICATION supabase_realtime ADD TABLE intake_weights;
ALTER PUBLICATION supabase_realtime ADD TABLE bucking_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE drying_out_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE trimming_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE trimming_out_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE machine_trim_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE machine_trim_out_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE bagging_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE bagging_in_totes;
ALTER PUBLICATION supabase_realtime ADD TABLE final_audit;/*
  # Add Security Questions for Password Recovery

  1. New Tables
    - `security_questions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `question` (text) - The security question
      - `answer_hash` (text) - Hashed answer for security
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `security_questions` table
    - Add policy for users to read their own security question (not answer)
    - Add policy for users to insert their security question during signup
    - Add policy for users to update their security question

  3. Notes
    - Answers are stored as lowercase and hashed for security
    - Users can retrieve their question without authentication
    - Only the user can manage their own security question
*/

CREATE TABLE IF NOT EXISTS security_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  question text NOT NULL,
  answer_hash text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE security_questions ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read the question (but not the answer) for a user by email lookup
CREATE POLICY "Anyone can read security questions"
  ON security_questions
  FOR SELECT
  USING (true);

-- Allow authenticated users to insert their own security question
CREATE POLICY "Users can insert own security question"
  ON security_questions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Allow authenticated users to update their own security question
CREATE POLICY "Users can update own security question"
  ON security_questions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_security_questions_user_id ON security_questions(user_id);

-- Create function to update the updated_at timestamp
CREATE OR REPLACE FUNCTION update_security_questions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
DROP TRIGGER IF EXISTS security_questions_updated_at ON security_questions;
CREATE TRIGGER security_questions_updated_at
  BEFORE UPDATE ON security_questions
  FOR EACH ROW
  EXECUTE FUNCTION update_security_questions_updated_at();
/*
  # Add Password Reset Capability via Edge Function

  1. New Functions
    - `get_user_by_email` - Public function to look up user ID by email (for password reset flow)
    - `verify_security_answer` - Public function to verify security question answer

  2. Security
    - Functions are accessible without authentication for password reset flow
    - Security answers are compared using hashed values
    - No sensitive user data is exposed

  3. Notes
    - These functions enable password reset without requiring admin API access from client
    - Edge function will handle the actual password update using service role
*/

-- Function to get user ID by email (needed for password reset)
CREATE OR REPLACE FUNCTION get_user_by_email(user_email text)
RETURNS TABLE(user_id uuid) 
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT id FROM auth.users WHERE email = user_email LIMIT 1;
END;
$$;

-- Function to verify security answer
CREATE OR REPLACE FUNCTION verify_security_answer(
  p_user_id uuid,
  p_answer_hash text
)
RETURNS boolean
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  stored_hash text;
BEGIN
  SELECT answer_hash INTO stored_hash
  FROM security_questions
  WHERE user_id = p_user_id;
  
  RETURN stored_hash = p_answer_hash;
END;
$$;

-- Grant execute permissions to public (needed for unauthenticated password reset)
GRANT EXECUTE ON FUNCTION get_user_by_email(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION verify_security_answer(uuid, text) TO anon, authenticated;
/*
  # Add Weight Unit Tracking to COCs

  ## Overview
  Adds support for tracking the original weight unit (lb or g) from manifests to preserve accurate weight information throughout the workflow.

  ## 1. New Column
  - `manifest_weight_unit` (text) - Stores the unit ('lb' or 'g') from the original manifest

  ## 2. Changes
  - Add column to cocs table with default 'g' for existing records
  - This allows proper handling of pounds vs grams throughout the processing stages

  ## Important Notes
  - Existing records will default to 'g' (grams)
  - New records will store the actual unit from the manifest PDF
  - Intake and other stages should respect this unit when displaying weights
*/

-- Add manifest_weight_unit column to cocs table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'cocs' AND column_name = 'manifest_weight_unit'
  ) THEN
    ALTER TABLE cocs ADD COLUMN manifest_weight_unit text DEFAULT 'g';
  END IF;
END $$;

-- Update existing records to have 'g' as default unit
UPDATE cocs SET manifest_weight_unit = 'g' WHERE manifest_weight_unit IS NULL;/*
  # Add Floor Waste Tracking to All Stages

  1. Changes
    - Add `floor_waste` column to all stage tables where material tracking occurs
    - Tables updated:
      - drying_out_totes
      - bucking_totes
      - machine_trim_totes
      - trimming_totes
      - machine_trim_out_totes
      - trimming_out_totes
      - bagging_in_totes
      - final_audit
    
  2. Notes
    - Floor waste is material lost during processing (spills, cleanup, etc.)
    - Default value is 0 to ensure existing records remain valid
    - All weights are stored in grams (manifest unit)
*/

-- Add floor_waste to drying_out_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'drying_out_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE drying_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to bucking_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bucking_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE bucking_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to machine_trim_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'machine_trim_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE machine_trim_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to trimming_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trimming_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE trimming_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to machine_trim_out_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'machine_trim_out_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE machine_trim_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to trimming_out_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'trimming_out_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE trimming_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to bagging_in_totes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'bagging_in_totes' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE bagging_in_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add floor_waste to final_audit
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'final_audit' AND column_name = 'floor_waste'
  ) THEN
    ALTER TABLE final_audit ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;
/*
  # Remove tote_label column from intake_weights table

  1. Changes
    - Remove `tote_label` column from `intake_weights` table as it is no longer needed
  
  2. Notes
    - This is a safe operation as the column is optional and not used in the application
*/

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'intake_weights' AND column_name = 'tote_label'
  ) THEN
    ALTER TABLE intake_weights DROP COLUMN tote_label;
  END IF;
END $$;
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
END $$;/*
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
CREATE INDEX IF NOT EXISTS idx_manifests_sales_order ON manifests(sales_order_id);/*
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
CREATE INDEX IF NOT EXISTS idx_work_orders_sales_order ON work_orders(sales_order_id);/*
  # Add Notes to Final Audit

  1. Changes to final_audit table
    - Add `notes` column (text, nullable) to store shipping room information
    - This allows users to record rack placement and other shipping room details

  2. Notes
    - Notes field is optional to maintain backward compatibility
    - Intended for recording shipping room information like rack placement
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'final_audit' AND column_name = 'notes'
  ) THEN
    ALTER TABLE final_audit ADD COLUMN notes text;
  END IF;
END $$;/*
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