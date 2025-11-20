-- Create storage bucket for social ID templates
INSERT INTO storage.buckets (id, name, public)
VALUES ('social-id-templates', 'social-id-templates', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for social-id-templates bucket
CREATE POLICY "Admins can upload template images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'social-id-templates' AND
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "Admins can update template images"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'social-id-templates' AND
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "Admins can delete template images"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'social-id-templates' AND
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "Anyone can view template images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'social-id-templates');

-- Add AI analysis fields to social_id_templates table
ALTER TABLE public.social_id_templates
ADD COLUMN IF NOT EXISTS ai_analysis JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS design_patterns TEXT,
ADD COLUMN IF NOT EXISTS texture_description TEXT;