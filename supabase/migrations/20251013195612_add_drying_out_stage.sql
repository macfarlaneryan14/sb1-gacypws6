/*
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
  USING (true);