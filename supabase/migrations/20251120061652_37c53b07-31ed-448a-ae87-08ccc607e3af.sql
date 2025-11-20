-- Create social_id_templates table for pre-configured card templates
CREATE TABLE IF NOT EXISTS public.social_id_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform VARCHAR(50) NOT NULL,
  name VARCHAR(255) NOT NULL,
  template_image_url TEXT NOT NULL,
  background_color VARCHAR(50),
  text_color VARCHAR(50),
  accent_color VARCHAR(50),
  qr_position JSONB DEFAULT '{"x": 0, "y": 0}'::jsonb,
  photo_position JSONB DEFAULT '{"x": 0, "y": 0, "width": 0, "height": 0}'::jsonb,
  text_positions JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.social_id_templates ENABLE ROW LEVEL SECURITY;

-- Public can view active templates
CREATE POLICY "Anyone can view active templates"
  ON public.social_id_templates
  FOR SELECT
  USING (is_active = true);

-- Only admins can manage templates
CREATE POLICY "Admins can manage templates"
  ON public.social_id_templates
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Create index for faster queries
CREATE INDEX idx_social_id_templates_platform ON public.social_id_templates(platform);
CREATE INDEX idx_social_id_templates_active ON public.social_id_templates(is_active);

-- Create trigger for updated_at
CREATE TRIGGER update_social_id_templates_updated_at
  BEFORE UPDATE ON public.social_id_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();