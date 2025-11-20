-- Create storage bucket for logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('card-logos', 'card-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload their own logos
CREATE POLICY "Users can upload their own logos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'card-logos' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to view their own logos
CREATE POLICY "Users can view their own logos"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'card-logos' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow public access to view logos (for sharing cards)
CREATE POLICY "Public can view all logos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'card-logos');

-- Allow users to delete their own logos
CREATE POLICY "Users can delete their own logos"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'card-logos' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to update their own logos
CREATE POLICY "Users can update their own logos"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'card-logos' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);