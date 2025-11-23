-- Create saved_collections table
CREATE TABLE IF NOT EXISTS public.saved_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  reference_image_url TEXT,
  base_prompt TEXT NOT NULL,
  share_token TEXT UNIQUE,
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create collection_prompts table
CREATE TABLE IF NOT EXISTS public.collection_prompts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID NOT NULL REFERENCES public.saved_collections(id) ON DELETE CASCADE,
  prompt_text TEXT NOT NULL,
  image_url TEXT,
  edited_image_url TEXT,
  display_order INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create collection_templates table
CREATE TABLE IF NOT EXISTS public.collection_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  base_prompt_structure TEXT NOT NULL,
  settings JSONB DEFAULT '{}'::jsonb,
  preview_image_url TEXT,
  is_active BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.saved_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies for saved_collections
CREATE POLICY "Users can view their own collections"
  ON public.saved_collections FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view public collections via share token"
  ON public.saved_collections FOR SELECT
  USING (is_public = true);

CREATE POLICY "Users can insert their own collections"
  ON public.saved_collections FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own collections"
  ON public.saved_collections FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own collections"
  ON public.saved_collections FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for collection_prompts
CREATE POLICY "Users can view prompts from their collections"
  ON public.collection_prompts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.saved_collections
      WHERE id = collection_prompts.collection_id
      AND (user_id = auth.uid() OR is_public = true)
    )
  );

CREATE POLICY "Users can insert prompts to their collections"
  ON public.collection_prompts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.saved_collections
      WHERE id = collection_prompts.collection_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update prompts in their collections"
  ON public.collection_prompts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.saved_collections
      WHERE id = collection_prompts.collection_id
      AND user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete prompts from their collections"
  ON public.collection_prompts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.saved_collections
      WHERE id = collection_prompts.collection_id
      AND user_id = auth.uid()
    )
  );

-- RLS Policies for collection_templates
CREATE POLICY "Anyone can view active templates"
  ON public.collection_templates FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage templates"
  ON public.collection_templates FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create indexes
CREATE INDEX idx_saved_collections_user_id ON public.saved_collections(user_id);
CREATE INDEX idx_saved_collections_share_token ON public.saved_collections(share_token);
CREATE INDEX idx_collection_prompts_collection_id ON public.collection_prompts(collection_id);
CREATE INDEX idx_collection_templates_category ON public.collection_templates(category);

-- Create trigger for updated_at
CREATE TRIGGER update_saved_collections_updated_at
  BEFORE UPDATE ON public.saved_collections
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_collection_prompts_updated_at
  BEFORE UPDATE ON public.collection_prompts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default templates
INSERT INTO public.collection_templates (name, description, category, base_prompt_structure, settings, display_order) VALUES
('Portrait Variations', 'Create diverse portrait variations with different angles, lighting, and expressions', 'portrait', 'Professional portrait of {subject}, {angle}, {lighting}, {expression}, high quality, detailed', '{"angles": ["front view", "side profile", "three-quarter view"], "lighting": ["natural light", "studio lighting", "golden hour", "dramatic lighting"], "expressions": ["smiling", "serious", "confident", "contemplative"]}', 1),
('Product Shots', 'Generate professional product photography with various backgrounds and angles', 'product', '{product} on {background}, {angle}, professional product photography, clean composition, high resolution', '{"backgrounds": ["white background", "wooden table", "marble surface", "lifestyle setting"], "angles": ["straight on", "45 degree angle", "top down", "close-up detail"]}', 2),
('Social Media Content', 'Create engaging social media posts with optimized compositions', 'social', '{subject} for social media, {style}, vibrant colors, eye-catching composition, {format}', '{"styles": ["modern minimalist", "bold and colorful", "elegant luxury", "casual lifestyle"], "formats": ["square 1:1", "portrait 4:5", "story 9:16"]}', 3),
('Brand Assets', 'Generate consistent brand imagery with your brand colors and style', 'brand', '{subject} in {brand_style}, professional, cohesive brand identity, {color_scheme}', '{"brand_styles": ["modern corporate", "creative artistic", "tech innovative", "classic elegant"], "color_schemes": ["monochromatic", "complementary colors", "brand colors", "neutral tones"]}', 4);

-- Create storage bucket for collections if not exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('collection-images', 'collection-images', true)
ON CONFLICT (id) DO NOTHING;