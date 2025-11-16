-- Make style-images bucket private for better security
UPDATE storage.buckets 
SET public = false 
WHERE id = 'style-images';

-- Drop existing policies if they exist to recreate them properly
DROP POLICY IF EXISTS "Users can view approved styles or own styles" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload their own style images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own style images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own style images" ON storage.objects;

-- Add RLS policy to allow users to view approved styles or their own styles
CREATE POLICY "Users can view approved styles or own styles"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'style-images' AND
  (
    -- Allow access to approved creative styles
    EXISTS (
      SELECT 1 FROM creative_styles
      WHERE image_url LIKE '%' || name || '%'
      AND is_approved = true
    )
    OR
    -- Allow users to access their own uploaded styles
    EXISTS (
      SELECT 1 FROM creative_styles
      WHERE image_url LIKE '%' || name || '%'
      AND user_id = auth.uid()
    )
  )
);

-- Add policy for users to upload their own style images
CREATE POLICY "Users can upload their own style images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'style-images' AND
  auth.uid() IS NOT NULL
);

-- Add policy for users to update their own style images
CREATE POLICY "Users can update their own style images"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'style-images' AND
  EXISTS (
    SELECT 1 FROM creative_styles
    WHERE image_url LIKE '%' || name || '%'
    AND user_id = auth.uid()
  )
);

-- Add policy for users to delete their own style images
CREATE POLICY "Users can delete their own style images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'style-images' AND
  EXISTS (
    SELECT 1 FROM creative_styles
    WHERE image_url LIKE '%' || name || '%'
    AND user_id = auth.uid()
  )
);