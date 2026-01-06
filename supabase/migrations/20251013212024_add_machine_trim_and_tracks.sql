/*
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
END $$;