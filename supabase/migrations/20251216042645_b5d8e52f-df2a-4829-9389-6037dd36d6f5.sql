-- Create storage bucket for trend preview images if not exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('trend-previews', 'trend-previews', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage policy for trend previews
CREATE POLICY "Anyone can view trend previews"
ON storage.objects FOR SELECT
USING (bucket_id = 'trend-previews');

CREATE POLICY "Admins can upload trend previews"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'trend-previews' 
  AND EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "Admins can delete trend previews"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'trend-previews' 
  AND EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);