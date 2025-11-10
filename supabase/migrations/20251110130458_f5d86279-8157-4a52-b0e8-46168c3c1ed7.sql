-- Create storage bucket for custom style images
INSERT INTO storage.buckets (id, name, public)
VALUES ('style-images', 'style-images', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload their own style images
CREATE POLICY "Users can upload their own style images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'style-images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Allow users to view all style images (public bucket)
CREATE POLICY "Anyone can view style images"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'style-images');

-- Allow users to delete their own style images
CREATE POLICY "Users can delete their own style images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'style-images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);