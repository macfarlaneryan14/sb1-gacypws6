/*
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
END $$;