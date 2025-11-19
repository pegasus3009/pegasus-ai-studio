-- Make style-images bucket public
UPDATE storage.buckets 
SET public = true 
WHERE id = 'style-images';

-- Drop existing policies if any
DROP POLICY IF EXISTS "Public users can view style images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload their own style images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own style images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own style images" ON storage.objects;

-- Allow everyone to view style images (public read)
CREATE POLICY "Public users can view style images"
ON storage.objects FOR SELECT
USING (bucket_id = 'style-images');

-- Allow authenticated users to upload to their own folder
CREATE POLICY "Authenticated users can upload their own style images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'style-images' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to update their own images
CREATE POLICY "Users can update their own style images"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'style-images' 
  AND auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'style-images' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to delete their own images
CREATE POLICY "Users can delete their own style images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'style-images' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);