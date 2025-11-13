-- Allow admins to upload creative style images
CREATE POLICY "Admins can upload creative style images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'style-images' 
  AND has_role(auth.uid(), 'admin'::app_role)
  AND name LIKE 'creative-styles/%'
);

-- Allow admins to update creative style images
CREATE POLICY "Admins can update creative style images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'style-images'
  AND has_role(auth.uid(), 'admin'::app_role)
  AND name LIKE 'creative-styles/%'
);

-- Allow admins to delete creative style images
CREATE POLICY "Admins can delete creative style images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'style-images'
  AND has_role(auth.uid(), 'admin'::app_role)
  AND name LIKE 'creative-styles/%'
);