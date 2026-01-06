/*
  # Cannabis Trimming COC Tracking System - Safe Setup Script

  This script is safe to run multiple times. It will:
  - Create tables if they don't exist
  - Drop and recreate all policies (to ensure they're correct)
  - Add columns if they don't exist
  - Set up storage buckets and indexes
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
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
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

-- Create sales_orders table
CREATE TABLE IF NOT EXISTS sales_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sales_order_number text UNIQUE NOT NULL,
  client_name text NOT NULL,
  expected_start_date date NOT NULL,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- Create work_orders table
CREATE TABLE IF NOT EXISTS work_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  completed boolean DEFAULT false
);

-- Create drying_out_totes table
CREATE TABLE IF NOT EXISTS drying_out_totes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coc_id uuid NOT NULL REFERENCES cocs(id) ON DELETE CASCADE,
  tote_number integer NOT NULL,
  weight numeric NOT NULL DEFAULT 0,
  recorded_by text NOT NULL,
  recorded_at timestamptz DEFAULT now()
);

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

-- Create security_questions table
CREATE TABLE IF NOT EXISTS security_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  question text NOT NULL,
  answer_hash text NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Add additional columns to sales_orders
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_orders' AND column_name = 'transportation_rate') THEN
    ALTER TABLE sales_orders ADD COLUMN transportation_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN transportation_rate_type text CHECK (transportation_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_orders' AND column_name = 'drying_rate') THEN
    ALTER TABLE sales_orders ADD COLUMN drying_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN drying_rate_type text CHECK (drying_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_orders' AND column_name = 'bucking_rate') THEN
    ALTER TABLE sales_orders ADD COLUMN bucking_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN bucking_rate_type text CHECK (bucking_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_orders' AND column_name = 'machine_trim_rate') THEN
    ALTER TABLE sales_orders ADD COLUMN machine_trim_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN machine_trim_rate_type text CHECK (machine_trim_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_orders' AND column_name = 'hand_trim_rate') THEN
    ALTER TABLE sales_orders ADD COLUMN hand_trim_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN hand_trim_rate_type text CHECK (hand_trim_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_orders' AND column_name = 'bagging_rate') THEN
    ALTER TABLE sales_orders ADD COLUMN bagging_rate numeric(10, 2);
    ALTER TABLE sales_orders ADD COLUMN bagging_rate_type text CHECK (bagging_rate_type IN ('per_finished_lb', 'per_wet_lb'));
  END IF;
END $$;

-- Add additional columns to manifests
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'manifests' AND column_name = 'pdf_file_path') THEN
    ALTER TABLE manifests ADD COLUMN pdf_file_path text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'manifests' AND column_name = 'pdf_uploaded_at') THEN
    ALTER TABLE manifests ADD COLUMN pdf_uploaded_at timestamptz;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'manifests' AND column_name = 'originating_entity') THEN
    ALTER TABLE manifests ADD COLUMN originating_entity text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'manifests' AND column_name = 'originating_license') THEN
    ALTER TABLE manifests ADD COLUMN originating_license text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'manifests' AND column_name = 'parsed_data') THEN
    ALTER TABLE manifests ADD COLUMN parsed_data jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'manifests' AND column_name = 'work_order_id') THEN
    ALTER TABLE manifests ADD COLUMN work_order_id uuid REFERENCES work_orders(id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'manifests' AND column_name = 'sales_order_id') THEN
    ALTER TABLE manifests ADD COLUMN sales_order_id uuid REFERENCES sales_orders(id);
  END IF;
END $$;

-- Add additional columns to cocs
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'cocs' AND column_name = 'package_tag') THEN
    ALTER TABLE cocs ADD COLUMN package_tag text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'cocs' AND column_name = 'label_code') THEN
    ALTER TABLE cocs ADD COLUMN label_code text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'cocs' AND column_name = 'track') THEN
    ALTER TABLE cocs ADD COLUMN track text DEFAULT 'hand_trim';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'cocs' AND column_name = 'services') THEN
    ALTER TABLE cocs ADD COLUMN services jsonb DEFAULT '["drying", "bucking", "hand_trim"]'::jsonb NOT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'cocs' AND column_name = 'manifest_weight_unit') THEN
    ALTER TABLE cocs ADD COLUMN manifest_weight_unit text DEFAULT 'g';
  END IF;
END $$;

-- Add tote tracking columns to intake_weights
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'intake_weights' AND column_name = 'tote_number') THEN
    ALTER TABLE intake_weights ADD COLUMN tote_number integer DEFAULT 1;
  END IF;
END $$;

-- Drop old unique constraint and add new one for intake_weights
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'intake_weights_coc_id_key') THEN
    ALTER TABLE intake_weights DROP CONSTRAINT intake_weights_coc_id_key;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'intake_weights_coc_id_tote_number_key') THEN
    ALTER TABLE intake_weights ADD CONSTRAINT intake_weights_coc_id_tote_number_key UNIQUE(coc_id, tote_number);
  END IF;
END $$;

-- Add additional columns to stage tables
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'trimming_totes' AND column_name = 'additional_stems_weight') THEN
    ALTER TABLE trimming_totes ADD COLUMN additional_stems_weight numeric DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'final_audit' AND column_name = 'additional_stems_weight') THEN
    ALTER TABLE final_audit ADD COLUMN additional_stems_weight numeric DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'final_audit' AND column_name = 'notes') THEN
    ALTER TABLE final_audit ADD COLUMN notes text;
  END IF;
END $$;

-- Add floor_waste columns to all stage tables
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'drying_out_totes' AND column_name = 'floor_waste') THEN
    ALTER TABLE drying_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'bucking_totes' AND column_name = 'floor_waste') THEN
    ALTER TABLE bucking_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'machine_trim_totes' AND column_name = 'floor_waste') THEN
    ALTER TABLE machine_trim_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'trimming_totes' AND column_name = 'floor_waste') THEN
    ALTER TABLE trimming_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'machine_trim_out_totes' AND column_name = 'floor_waste') THEN
    ALTER TABLE machine_trim_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'trimming_out_totes' AND column_name = 'floor_waste') THEN
    ALTER TABLE trimming_out_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'bagging_in_totes' AND column_name = 'floor_waste') THEN
    ALTER TABLE bagging_in_totes ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'final_audit' AND column_name = 'floor_waste') THEN
    ALTER TABLE final_audit ADD COLUMN floor_waste numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add columns to work_orders
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'work_orders' AND column_name = 'facility') THEN
    ALTER TABLE work_orders ADD COLUMN facility text DEFAULT 'Salinas';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'work_orders' AND column_name = 'notes') THEN
    ALTER TABLE work_orders ADD COLUMN notes text DEFAULT '' NOT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'work_orders' AND column_name = 'due_date') THEN
    ALTER TABLE work_orders ADD COLUMN due_date date;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'work_orders' AND column_name = 'priority') THEN
    ALTER TABLE work_orders ADD COLUMN priority integer;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'work_orders' AND column_name = 'sales_order_id') THEN
    ALTER TABLE work_orders ADD COLUMN sales_order_id uuid REFERENCES sales_orders(id);
  END IF;
END $$;

-- Add check constraint for facility
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'work_orders_facility_check') THEN
    ALTER TABLE work_orders ADD CONSTRAINT work_orders_facility_check CHECK (facility IN ('Lancaster', 'Salinas'));
  END IF;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_manifests_number ON manifests(manifest_number);
CREATE INDEX IF NOT EXISTS idx_cocs_manifest_id ON cocs(manifest_id);
CREATE INDEX IF NOT EXISTS idx_cocs_stage ON cocs(current_stage);
CREATE INDEX IF NOT EXISTS idx_bucking_totes_coc_id ON bucking_totes(coc_id);
CREATE INDEX IF NOT EXISTS trimming_totes_coc_id_idx ON trimming_totes(coc_id);
CREATE INDEX IF NOT EXISTS bagging_totes_coc_id_idx ON bagging_totes(coc_id);
CREATE INDEX IF NOT EXISTS idx_manifests_work_order_id ON manifests(work_order_id);
CREATE INDEX IF NOT EXISTS idx_manifests_sales_order ON manifests(sales_order_id);
CREATE INDEX IF NOT EXISTS idx_work_orders_name ON work_orders(name);
CREATE INDEX IF NOT EXISTS idx_work_orders_sales_order ON work_orders(sales_order_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_number ON sales_orders(sales_order_number);
CREATE INDEX IF NOT EXISTS idx_security_questions_user_id ON security_questions(user_id);

-- Create storage bucket for PDFs
INSERT INTO storage.buckets (id, name, public)
VALUES ('manifest-pdfs', 'manifest-pdfs', false)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS on all tables
ALTER TABLE sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE manifests ENABLE ROW LEVEL SECURITY;
ALTER TABLE cocs ENABLE ROW LEVEL SECURITY;
ALTER TABLE intake_weights ENABLE ROW LEVEL SECURITY;
ALTER TABLE bucking_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE trimming_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE bagging_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE final_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE drying_out_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE trimming_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE bagging_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_trim_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE trimming_out_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE machine_trim_out_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE bagging_in_totes ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_questions ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies and recreate them
-- Sales orders policies
DROP POLICY IF EXISTS "Authenticated users can read all sales_orders" ON sales_orders;
DROP POLICY IF EXISTS "Authenticated users can insert sales_orders" ON sales_orders;
DROP POLICY IF EXISTS "Authenticated users can update sales_orders" ON sales_orders;
DROP POLICY IF EXISTS "Authenticated users can delete sales_orders" ON sales_orders;

CREATE POLICY "Authenticated users can read all sales_orders" ON sales_orders FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert sales_orders" ON sales_orders FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update sales_orders" ON sales_orders FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete sales_orders" ON sales_orders FOR DELETE TO authenticated USING (true);

-- Manifests policies
DROP POLICY IF EXISTS "Allow authenticated users to view manifests" ON manifests;
DROP POLICY IF EXISTS "Allow authenticated users to insert manifests" ON manifests;
DROP POLICY IF EXISTS "Allow authenticated users to update manifests" ON manifests;
DROP POLICY IF EXISTS "Allow authenticated users to delete manifests" ON manifests;
DROP POLICY IF EXISTS "Authenticated users can read all manifests" ON manifests;
DROP POLICY IF EXISTS "Authenticated users can insert manifests" ON manifests;
DROP POLICY IF EXISTS "Authenticated users can update manifests" ON manifests;
DROP POLICY IF EXISTS "Authenticated users can delete manifests" ON manifests;

CREATE POLICY "Authenticated users can read all manifests" ON manifests FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert manifests" ON manifests FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update manifests" ON manifests FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete manifests" ON manifests FOR DELETE TO authenticated USING (true);

-- COCs policies
DROP POLICY IF EXISTS "Allow authenticated users to view cocs" ON cocs;
DROP POLICY IF EXISTS "Allow authenticated users to insert cocs" ON cocs;
DROP POLICY IF EXISTS "Allow authenticated users to update cocs" ON cocs;
DROP POLICY IF EXISTS "Allow authenticated users to delete cocs" ON cocs;
DROP POLICY IF EXISTS "Authenticated users can read all cocs" ON cocs;
DROP POLICY IF EXISTS "Authenticated users can insert cocs" ON cocs;
DROP POLICY IF EXISTS "Authenticated users can update cocs" ON cocs;
DROP POLICY IF EXISTS "Authenticated users can delete cocs" ON cocs;

CREATE POLICY "Authenticated users can read all cocs" ON cocs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert cocs" ON cocs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update cocs" ON cocs FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete cocs" ON cocs FOR DELETE TO authenticated USING (true);

-- Intake weights policies
DROP POLICY IF EXISTS "Allow authenticated users to view intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Allow authenticated users to insert intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Allow authenticated users to update intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Allow authenticated users to delete intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Authenticated users can read all intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Authenticated users can insert intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Authenticated users can update intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Authenticated users can delete intake_weights" ON intake_weights;

CREATE POLICY "Authenticated users can read all intake_weights" ON intake_weights FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert intake_weights" ON intake_weights FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update intake_weights" ON intake_weights FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete intake_weights" ON intake_weights FOR DELETE TO authenticated USING (true);

-- Bucking totes policies
DROP POLICY IF EXISTS "Allow authenticated users to view bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Allow authenticated users to insert bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Allow authenticated users to update bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Allow authenticated users to delete bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Authenticated users can read all bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Authenticated users can insert bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Authenticated users can update bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Authenticated users can delete bucking_totes" ON bucking_totes;

CREATE POLICY "Authenticated users can read all bucking_totes" ON bucking_totes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert bucking_totes" ON bucking_totes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update bucking_totes" ON bucking_totes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete bucking_totes" ON bucking_totes FOR DELETE TO authenticated USING (true);

-- Trimming data policies
DROP POLICY IF EXISTS "Allow authenticated users to view trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Allow authenticated users to insert trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Allow authenticated users to update trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Allow authenticated users to delete trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Authenticated users can read all trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Authenticated users can insert trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Authenticated users can update trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Authenticated users can delete trimming_data" ON trimming_data;

CREATE POLICY "Authenticated users can read all trimming_data" ON trimming_data FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert trimming_data" ON trimming_data FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update trimming_data" ON trimming_data FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete trimming_data" ON trimming_data FOR DELETE TO authenticated USING (true);

-- Bagging data policies
DROP POLICY IF EXISTS "Allow authenticated users to view bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Allow authenticated users to insert bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Allow authenticated users to update bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Allow authenticated users to delete bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Authenticated users can read all bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Authenticated users can insert bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Authenticated users can update bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Authenticated users can delete bagging_data" ON bagging_data;

CREATE POLICY "Authenticated users can read all bagging_data" ON bagging_data FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert bagging_data" ON bagging_data FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update bagging_data" ON bagging_data FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete bagging_data" ON bagging_data FOR DELETE TO authenticated USING (true);

-- Final audit policies
DROP POLICY IF EXISTS "Allow authenticated users to view final_audit" ON final_audit;
DROP POLICY IF EXISTS "Allow authenticated users to insert final_audit" ON final_audit;
DROP POLICY IF EXISTS "Allow authenticated users to update final_audit" ON final_audit;
DROP POLICY IF EXISTS "Allow authenticated users to delete final_audit" ON final_audit;
DROP POLICY IF EXISTS "Authenticated users can read all final_audit" ON final_audit;
DROP POLICY IF EXISTS "Authenticated users can insert final_audit" ON final_audit;
DROP POLICY IF EXISTS "Authenticated users can update final_audit" ON final_audit;
DROP POLICY IF EXISTS "Authenticated users can delete final_audit" ON final_audit;

CREATE POLICY "Authenticated users can read all final_audit" ON final_audit FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert final_audit" ON final_audit FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update final_audit" ON final_audit FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete final_audit" ON final_audit FOR DELETE TO authenticated USING (true);

-- Work orders policies
DROP POLICY IF EXISTS "Users can view their own work orders" ON work_orders;
DROP POLICY IF EXISTS "Users can create work orders" ON work_orders;
DROP POLICY IF EXISTS "Users can update their own work orders" ON work_orders;
DROP POLICY IF EXISTS "Users can delete their own work orders" ON work_orders;
DROP POLICY IF EXISTS "Authenticated users can read all work_orders" ON work_orders;
DROP POLICY IF EXISTS "Authenticated users can insert work_orders" ON work_orders;
DROP POLICY IF EXISTS "Authenticated users can update work_orders" ON work_orders;
DROP POLICY IF EXISTS "Authenticated users can delete work_orders" ON work_orders;

CREATE POLICY "Authenticated users can read all work_orders" ON work_orders FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert work_orders" ON work_orders FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update work_orders" ON work_orders FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete work_orders" ON work_orders FOR DELETE TO authenticated USING (true);

-- Drying out totes policies
DROP POLICY IF EXISTS "Authenticated users can read all drying_out_totes" ON drying_out_totes;
DROP POLICY IF EXISTS "Authenticated users can insert drying_out_totes" ON drying_out_totes;
DROP POLICY IF EXISTS "Authenticated users can update drying_out_totes" ON drying_out_totes;
DROP POLICY IF EXISTS "Authenticated users can delete drying_out_totes" ON drying_out_totes;

CREATE POLICY "Authenticated users can read all drying_out_totes" ON drying_out_totes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert drying_out_totes" ON drying_out_totes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update drying_out_totes" ON drying_out_totes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete drying_out_totes" ON drying_out_totes FOR DELETE TO authenticated USING (true);

-- Trimming totes policies
DROP POLICY IF EXISTS "Users can view trimming totes" ON trimming_totes;
DROP POLICY IF EXISTS "Users can insert trimming totes" ON trimming_totes;
DROP POLICY IF EXISTS "Users can update trimming totes" ON trimming_totes;
DROP POLICY IF EXISTS "Users can delete trimming totes" ON trimming_totes;
DROP POLICY IF EXISTS "Authenticated users can read all trimming_totes" ON trimming_totes;
DROP POLICY IF EXISTS "Authenticated users can insert trimming_totes" ON trimming_totes;
DROP POLICY IF EXISTS "Authenticated users can update trimming_totes" ON trimming_totes;
DROP POLICY IF EXISTS "Authenticated users can delete trimming_totes" ON trimming_totes;

CREATE POLICY "Authenticated users can read all trimming_totes" ON trimming_totes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert trimming_totes" ON trimming_totes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update trimming_totes" ON trimming_totes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete trimming_totes" ON trimming_totes FOR DELETE TO authenticated USING (true);

-- Bagging totes policies
DROP POLICY IF EXISTS "Users can view bagging totes" ON bagging_totes;
DROP POLICY IF EXISTS "Users can insert bagging totes" ON bagging_totes;
DROP POLICY IF EXISTS "Users can update bagging totes" ON bagging_totes;
DROP POLICY IF EXISTS "Users can delete bagging totes" ON bagging_totes;
DROP POLICY IF EXISTS "Authenticated users can read all bagging_totes" ON bagging_totes;
DROP POLICY IF EXISTS "Authenticated users can insert bagging_totes" ON bagging_totes;
DROP POLICY IF EXISTS "Authenticated users can update bagging_totes" ON bagging_totes;
DROP POLICY IF EXISTS "Authenticated users can delete bagging_totes" ON bagging_totes;

CREATE POLICY "Authenticated users can read all bagging_totes" ON bagging_totes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert bagging_totes" ON bagging_totes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update bagging_totes" ON bagging_totes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete bagging_totes" ON bagging_totes FOR DELETE TO authenticated USING (true);

-- Machine trim totes policies
DROP POLICY IF EXISTS "Users can view machine trim totes" ON machine_trim_totes;
DROP POLICY IF EXISTS "Users can insert machine trim totes" ON machine_trim_totes;
DROP POLICY IF EXISTS "Users can update machine trim totes" ON machine_trim_totes;
DROP POLICY IF EXISTS "Users can delete machine trim totes" ON machine_trim_totes;

CREATE POLICY "Users can view machine trim totes" ON machine_trim_totes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert machine trim totes" ON machine_trim_totes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can update machine trim totes" ON machine_trim_totes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Users can delete machine trim totes" ON machine_trim_totes FOR DELETE TO authenticated USING (true);

-- Trimming out totes policies
DROP POLICY IF EXISTS "Users can view trimming out totes" ON trimming_out_totes;
DROP POLICY IF EXISTS "Users can insert trimming out totes" ON trimming_out_totes;
DROP POLICY IF EXISTS "Users can update trimming out totes" ON trimming_out_totes;
DROP POLICY IF EXISTS "Users can delete trimming out totes" ON trimming_out_totes;

CREATE POLICY "Users can view trimming out totes" ON trimming_out_totes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert trimming out totes" ON trimming_out_totes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can update trimming out totes" ON trimming_out_totes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Users can delete trimming out totes" ON trimming_out_totes FOR DELETE TO authenticated USING (true);

-- Machine trim out totes policies
DROP POLICY IF EXISTS "Users can view machine trim out totes" ON machine_trim_out_totes;
DROP POLICY IF EXISTS "Users can insert machine trim out totes" ON machine_trim_out_totes;
DROP POLICY IF EXISTS "Users can update machine trim out totes" ON machine_trim_out_totes;
DROP POLICY IF EXISTS "Users can delete machine trim out totes" ON machine_trim_out_totes;

CREATE POLICY "Users can view machine trim out totes" ON machine_trim_out_totes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert machine trim out totes" ON machine_trim_out_totes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can update machine trim out totes" ON machine_trim_out_totes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Users can delete machine trim out totes" ON machine_trim_out_totes FOR DELETE TO authenticated USING (true);

-- Bagging in totes policies
DROP POLICY IF EXISTS "Users can view bagging in totes" ON bagging_in_totes;
DROP POLICY IF EXISTS "Users can insert bagging in totes" ON bagging_in_totes;
DROP POLICY IF EXISTS "Users can update bagging in totes" ON bagging_in_totes;
DROP POLICY IF EXISTS "Users can delete bagging in totes" ON bagging_in_totes;

CREATE POLICY "Users can view bagging in totes" ON bagging_in_totes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert bagging in totes" ON bagging_in_totes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can update bagging in totes" ON bagging_in_totes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Users can delete bagging in totes" ON bagging_in_totes FOR DELETE TO authenticated USING (true);

-- Security questions policies
DROP POLICY IF EXISTS "Anyone can read security questions" ON security_questions;
DROP POLICY IF EXISTS "Users can insert own security question" ON security_questions;
DROP POLICY IF EXISTS "Users can update own security question" ON security_questions;

CREATE POLICY "Anyone can read security questions" ON security_questions FOR SELECT USING (true);
CREATE POLICY "Users can insert own security question" ON security_questions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own security question" ON security_questions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- =============================================
-- ANON POLICIES FOR SANDBOX MODE
-- =============================================
-- These policies allow unauthenticated users to access the system in sandbox mode

-- Work Orders anon policies
DROP POLICY IF EXISTS "Anon users can read all work_orders" ON work_orders;
DROP POLICY IF EXISTS "Anon users can insert work_orders" ON work_orders;
DROP POLICY IF EXISTS "Anon users can update work_orders" ON work_orders;
DROP POLICY IF EXISTS "Anon users can delete work_orders" ON work_orders;

CREATE POLICY "Anon users can read all work_orders" ON work_orders FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert work_orders" ON work_orders FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update work_orders" ON work_orders FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete work_orders" ON work_orders FOR DELETE TO anon USING (true);

-- Manifests anon policies
DROP POLICY IF EXISTS "Anon users can read all manifests" ON manifests;
DROP POLICY IF EXISTS "Anon users can insert manifests" ON manifests;
DROP POLICY IF EXISTS "Anon users can update manifests" ON manifests;
DROP POLICY IF EXISTS "Anon users can delete manifests" ON manifests;

CREATE POLICY "Anon users can read all manifests" ON manifests FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert manifests" ON manifests FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update manifests" ON manifests FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete manifests" ON manifests FOR DELETE TO anon USING (true);

-- COCs anon policies
DROP POLICY IF EXISTS "Anon users can read all cocs" ON cocs;
DROP POLICY IF EXISTS "Anon users can insert cocs" ON cocs;
DROP POLICY IF EXISTS "Anon users can update cocs" ON cocs;
DROP POLICY IF EXISTS "Anon users can delete cocs" ON cocs;

CREATE POLICY "Anon users can read all cocs" ON cocs FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert cocs" ON cocs FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update cocs" ON cocs FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete cocs" ON cocs FOR DELETE TO anon USING (true);

-- Intake Weights anon policies
DROP POLICY IF EXISTS "Anon users can read all intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Anon users can insert intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Anon users can update intake_weights" ON intake_weights;
DROP POLICY IF EXISTS "Anon users can delete intake_weights" ON intake_weights;

CREATE POLICY "Anon users can read all intake_weights" ON intake_weights FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert intake_weights" ON intake_weights FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update intake_weights" ON intake_weights FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete intake_weights" ON intake_weights FOR DELETE TO anon USING (true);

-- Bucking Totes anon policies
DROP POLICY IF EXISTS "Anon users can read all bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Anon users can insert bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Anon users can update bucking_totes" ON bucking_totes;
DROP POLICY IF EXISTS "Anon users can delete bucking_totes" ON bucking_totes;

CREATE POLICY "Anon users can read all bucking_totes" ON bucking_totes FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert bucking_totes" ON bucking_totes FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update bucking_totes" ON bucking_totes FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete bucking_totes" ON bucking_totes FOR DELETE TO anon USING (true);

-- Drying Out Totes anon policies
DROP POLICY IF EXISTS "Anon users can read all drying_out_totes" ON drying_out_totes;
DROP POLICY IF EXISTS "Anon users can insert drying_out_totes" ON drying_out_totes;
DROP POLICY IF EXISTS "Anon users can update drying_out_totes" ON drying_out_totes;
DROP POLICY IF EXISTS "Anon users can delete drying_out_totes" ON drying_out_totes;

CREATE POLICY "Anon users can read all drying_out_totes" ON drying_out_totes FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert drying_out_totes" ON drying_out_totes FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update drying_out_totes" ON drying_out_totes FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete drying_out_totes" ON drying_out_totes FOR DELETE TO anon USING (true);

-- Trimming Totes anon policies
DROP POLICY IF EXISTS "Anon users can read all trimming_totes" ON trimming_totes;
DROP POLICY IF EXISTS "Anon users can insert trimming_totes" ON trimming_totes;
DROP POLICY IF EXISTS "Anon users can update trimming_totes" ON trimming_totes;
DROP POLICY IF EXISTS "Anon users can delete trimming_totes" ON trimming_totes;

CREATE POLICY "Anon users can read all trimming_totes" ON trimming_totes FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert trimming_totes" ON trimming_totes FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update trimming_totes" ON trimming_totes FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete trimming_totes" ON trimming_totes FOR DELETE TO anon USING (true);

-- Trimming Out Totes anon policies
DROP POLICY IF EXISTS "Anon users can read all trimming_out_totes" ON trimming_out_totes;
DROP POLICY IF EXISTS "Anon users can insert trimming_out_totes" ON trimming_out_totes;
DROP POLICY IF EXISTS "Anon users can update trimming_out_totes" ON trimming_out_totes;
DROP POLICY IF EXISTS "Anon users can delete trimming_out_totes" ON trimming_out_totes;

CREATE POLICY "Anon users can read all trimming_out_totes" ON trimming_out_totes FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert trimming_out_totes" ON trimming_out_totes FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update trimming_out_totes" ON trimming_out_totes FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete trimming_out_totes" ON trimming_out_totes FOR DELETE TO anon USING (true);

-- Machine Trim Totes anon policies
DROP POLICY IF EXISTS "Anon users can read all machine_trim_totes" ON machine_trim_totes;
DROP POLICY IF EXISTS "Anon users can insert machine_trim_totes" ON machine_trim_totes;
DROP POLICY IF EXISTS "Anon users can update machine_trim_totes" ON machine_trim_totes;
DROP POLICY IF EXISTS "Anon users can delete machine_trim_totes" ON machine_trim_totes;

CREATE POLICY "Anon users can read all machine_trim_totes" ON machine_trim_totes FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert machine_trim_totes" ON machine_trim_totes FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update machine_trim_totes" ON machine_trim_totes FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete machine_trim_totes" ON machine_trim_totes FOR DELETE TO anon USING (true);

-- Machine Trim Out Totes anon policies
DROP POLICY IF EXISTS "Anon users can read all machine_trim_out_totes" ON machine_trim_out_totes;
DROP POLICY IF EXISTS "Anon users can insert machine_trim_out_totes" ON machine_trim_out_totes;
DROP POLICY IF EXISTS "Anon users can update machine_trim_out_totes" ON machine_trim_out_totes;
DROP POLICY IF EXISTS "Anon users can delete machine_trim_out_totes" ON machine_trim_out_totes;

CREATE POLICY "Anon users can read all machine_trim_out_totes" ON machine_trim_out_totes FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert machine_trim_out_totes" ON machine_trim_out_totes FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update machine_trim_out_totes" ON machine_trim_out_totes FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete machine_trim_out_totes" ON machine_trim_out_totes FOR DELETE TO anon USING (true);

-- Bagging In Totes anon policies
DROP POLICY IF EXISTS "Anon users can read all bagging_in_totes" ON bagging_in_totes;
DROP POLICY IF EXISTS "Anon users can insert bagging_in_totes" ON bagging_in_totes;
DROP POLICY IF EXISTS "Anon users can update bagging_in_totes" ON bagging_in_totes;
DROP POLICY IF EXISTS "Anon users can delete bagging_in_totes" ON bagging_in_totes;

CREATE POLICY "Anon users can read all bagging_in_totes" ON bagging_in_totes FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert bagging_in_totes" ON bagging_in_totes FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update bagging_in_totes" ON bagging_in_totes FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete bagging_in_totes" ON bagging_in_totes FOR DELETE TO anon USING (true);

-- Bagging Totes anon policies
DROP POLICY IF EXISTS "Anon users can read all bagging_totes" ON bagging_totes;
DROP POLICY IF EXISTS "Anon users can insert bagging_totes" ON bagging_totes;
DROP POLICY IF EXISTS "Anon users can update bagging_totes" ON bagging_totes;
DROP POLICY IF EXISTS "Anon users can delete bagging_totes" ON bagging_totes;

CREATE POLICY "Anon users can read all bagging_totes" ON bagging_totes FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert bagging_totes" ON bagging_totes FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update bagging_totes" ON bagging_totes FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete bagging_totes" ON bagging_totes FOR DELETE TO anon USING (true);

-- Final Audit anon policies
DROP POLICY IF EXISTS "Anon users can read all final_audit" ON final_audit;
DROP POLICY IF EXISTS "Anon users can insert final_audit" ON final_audit;
DROP POLICY IF EXISTS "Anon users can update final_audit" ON final_audit;
DROP POLICY IF EXISTS "Anon users can delete final_audit" ON final_audit;

CREATE POLICY "Anon users can read all final_audit" ON final_audit FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert final_audit" ON final_audit FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update final_audit" ON final_audit FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete final_audit" ON final_audit FOR DELETE TO anon USING (true);

-- Trimming Data anon policies
DROP POLICY IF EXISTS "Anon users can read all trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Anon users can insert trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Anon users can update trimming_data" ON trimming_data;
DROP POLICY IF EXISTS "Anon users can delete trimming_data" ON trimming_data;

CREATE POLICY "Anon users can read all trimming_data" ON trimming_data FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert trimming_data" ON trimming_data FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update trimming_data" ON trimming_data FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete trimming_data" ON trimming_data FOR DELETE TO anon USING (true);

-- Bagging Data anon policies
DROP POLICY IF EXISTS "Anon users can read all bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Anon users can insert bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Anon users can update bagging_data" ON bagging_data;
DROP POLICY IF EXISTS "Anon users can delete bagging_data" ON bagging_data;

CREATE POLICY "Anon users can read all bagging_data" ON bagging_data FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert bagging_data" ON bagging_data FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update bagging_data" ON bagging_data FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete bagging_data" ON bagging_data FOR DELETE TO anon USING (true);

-- Sales Orders anon policies
DROP POLICY IF EXISTS "Anon users can read all sales_orders" ON sales_orders;
DROP POLICY IF EXISTS "Anon users can insert sales_orders" ON sales_orders;
DROP POLICY IF EXISTS "Anon users can update sales_orders" ON sales_orders;
DROP POLICY IF EXISTS "Anon users can delete sales_orders" ON sales_orders;

CREATE POLICY "Anon users can read all sales_orders" ON sales_orders FOR SELECT TO anon USING (true);
CREATE POLICY "Anon users can insert sales_orders" ON sales_orders FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Anon users can update sales_orders" ON sales_orders FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Anon users can delete sales_orders" ON sales_orders FOR DELETE TO anon USING (true);

-- Storage policies
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated users can upload manifest PDFs') THEN
    EXECUTE 'CREATE POLICY "Authenticated users can upload manifest PDFs" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = ''manifest-pdfs'')';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated users can view manifest PDFs') THEN
    EXECUTE 'CREATE POLICY "Authenticated users can view manifest PDFs" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = ''manifest-pdfs'')';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated users can delete manifest PDFs') THEN
    EXECUTE 'CREATE POLICY "Authenticated users can delete manifest PDFs" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = ''manifest-pdfs'')';
  END IF;
END $$;

-- Create helper functions
CREATE OR REPLACE FUNCTION get_user_by_email(user_email text)
RETURNS TABLE(user_id uuid)
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY SELECT id FROM auth.users WHERE email = user_email LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION verify_security_answer(p_user_id uuid, p_answer_hash text)
RETURNS boolean
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  stored_hash text;
BEGIN
  SELECT answer_hash INTO stored_hash FROM security_questions WHERE user_id = p_user_id;
  RETURN stored_hash = p_answer_hash;
END;
$$;

GRANT EXECUTE ON FUNCTION get_user_by_email(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION verify_security_answer(uuid, text) TO anon, authenticated;

-- Create trigger function
CREATE OR REPLACE FUNCTION update_security_questions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS security_questions_updated_at ON security_questions;
CREATE TRIGGER security_questions_updated_at
  BEFORE UPDATE ON security_questions
  FOR EACH ROW
  EXECUTE FUNCTION update_security_questions_updated_at();

-- Create test user for sandbox (Email: test.user@trimco.com, Password: test123)
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  invited_at,
  confirmation_token,
  confirmation_sent_at,
  recovery_token,
  recovery_sent_at,
  email_change_token_new,
  email_change,
  email_change_sent_at,
  last_sign_in_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  created_at,
  updated_at,
  phone,
  phone_confirmed_at,
  phone_change,
  phone_change_token,
  phone_change_sent_at,
  email_change_token_current,
  email_change_confirm_status,
  banned_until,
  reauthentication_token,
  reauthentication_sent_at
)
SELECT
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'test.user@trimco.com',
  crypt('test123', gen_salt('bf')),
  now(),
  NULL,
  '',
  NULL,
  '',
  NULL,
  '',
  '',
  NULL,
  NULL,
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  false,
  now(),
  now(),
  NULL,
  NULL,
  '',
  '',
  NULL,
  '',
  0,
  NULL,
  '',
  NULL
WHERE NOT EXISTS (
  SELECT 1 FROM auth.users WHERE email = 'test.user@trimco.com'
);

-- Insert identity for test user
INSERT INTO auth.identities (
  id,
  user_id,
  provider_id,
  provider,
  identity_data,
  last_sign_in_at,
  created_at,
  updated_at
)
SELECT
  gen_random_uuid(),
  u.id,
  u.id::text,
  'email',
  jsonb_build_object(
    'sub', u.id::text,
    'email', 'test.user@trimco.com',
    'email_verified', true,
    'phone_verified', false
  ),
  now(),
  now(),
  now()
FROM auth.users u
WHERE u.email = 'test.user@trimco.com'
AND NOT EXISTS (
  SELECT 1 FROM auth.identities WHERE user_id = u.id
);

-- Insert security question for test user
INSERT INTO security_questions (
  user_id,
  question,
  answer_hash
)
SELECT
  u.id,
  'What was the name of your first pet?',
  encode(digest('test', 'sha256'), 'base64')
FROM auth.users u
WHERE u.email = 'test.user@trimco.com'
AND NOT EXISTS (
  SELECT 1 FROM security_questions WHERE user_id = u.id
);
