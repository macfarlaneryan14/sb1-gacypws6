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
