-- Create RLS policies for collection-images bucket
CREATE POLICY "Users can upload to collection-images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'collection-images' 
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Users can view collection images"
ON storage.objects FOR SELECT
USING (bucket_id = 'collection-images');

CREATE POLICY "Users can update their own images in collection-images"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'collection-images' 
  AND auth.uid() IS NOT NULL
);

CREATE POLICY "Users can delete their own images in collection-images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'collection-images' 
  AND auth.uid() IS NOT NULL
);