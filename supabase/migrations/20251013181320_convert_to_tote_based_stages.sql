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
