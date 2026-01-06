/*
  # Add anonymous user storage policies
  
  1. Changes
    - Add INSERT policy for anonymous users to upload manifest PDFs
    - Add SELECT policy for anonymous users to view manifest PDFs
    - Add DELETE policy for anonymous users to delete manifest PDFs
  
  2. Security
    - Allows unauthenticated users to upload, view, and delete manifest PDFs
    - Required for the application to work without authentication
*/

-- Drop existing anon policies if they exist
DROP POLICY IF EXISTS "Anon users can upload manifest PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Anon users can view manifest PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Anon users can delete manifest PDFs" ON storage.objects;

-- Allow anonymous users to upload manifest PDFs
CREATE POLICY "Anon users can upload manifest PDFs"
  ON storage.objects
  FOR INSERT
  TO anon
  WITH CHECK (bucket_id = 'manifest-pdfs');

-- Allow anonymous users to view manifest PDFs
CREATE POLICY "Anon users can view manifest PDFs"
  ON storage.objects
  FOR SELECT
  TO anon
  USING (bucket_id = 'manifest-pdfs');

-- Allow anonymous users to delete manifest PDFs
CREATE POLICY "Anon users can delete manifest PDFs"
  ON storage.objects
  FOR DELETE
  TO anon
  USING (bucket_id = 'manifest-pdfs');