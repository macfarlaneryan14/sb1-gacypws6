/*
  # Add UPDATE storage policy for anonymous users
  
  1. Changes
    - Add UPDATE policy for anonymous users on storage.objects
  
  2. Security
    - Allows anonymous users to update objects in manifest-pdfs bucket
    - Required for file overwrites and metadata updates
*/

-- Drop existing update policies if they exist
DROP POLICY IF EXISTS "Anon users can update manifest PDFs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update manifest PDFs" ON storage.objects;

-- Allow anonymous users to update manifest PDFs
CREATE POLICY "Anon users can update manifest PDFs"
  ON storage.objects
  FOR UPDATE
  TO anon
  USING (bucket_id = 'manifest-pdfs')
  WITH CHECK (bucket_id = 'manifest-pdfs');

-- Allow authenticated users to update manifest PDFs
CREATE POLICY "Authenticated users can update manifest PDFs"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'manifest-pdfs')
  WITH CHECK (bucket_id = 'manifest-pdfs');