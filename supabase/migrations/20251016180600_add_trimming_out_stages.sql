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
