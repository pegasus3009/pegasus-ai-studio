-- Create trend_templates table for admin-managed trends
CREATE TABLE public.trend_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  tag text NOT NULL DEFAULT 'New',
  preview_image_url text,
  base_prompt text NOT NULL,
  custom_prompts jsonb DEFAULT '[]'::jsonb,
  is_active boolean DEFAULT true,
  display_order integer DEFAULT 0,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.trend_templates ENABLE ROW LEVEL SECURITY;

-- Policies: Anyone can view active trends
CREATE POLICY "Anyone can view active trends"
ON public.trend_templates
FOR SELECT
USING (is_active = true);

-- Admins can manage all trends
CREATE POLICY "Admins can manage trends"
ON public.trend_templates
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Update trigger
CREATE TRIGGER update_trend_templates_updated_at
BEFORE UPDATE ON public.trend_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default trends from the hardcoded array
INSERT INTO public.trend_templates (title, description, tag, base_prompt, display_order, custom_prompts) VALUES
('AI Avatar Styles', 'Transform into different characters and styles', 'Popular', 
'Transform this photo into a stylized AI avatar with enhanced features, smooth skin tones, artistic lighting, and a modern digital art aesthetic. Keep the person''s identity recognizable while adding creative enhancements.', 
1, '["smooth skin tones", "artistic lighting", "modern digital art aesthetic"]'::jsonb),

('Vintage Filters', 'Classic film and retro photo effects', 'Trending',
'Apply vintage film effects to this photo: add warm color grading with faded highlights, subtle grain texture, soft vignette, and nostalgic 1970s-1990s analog film characteristics. Create an authentic retro aesthetic.',
2, '["warm color grading", "subtle grain texture", "soft vignette"]'::jsonb),

('Fantasy Effects', 'Magical and surreal transformations', 'Hot',
'Transform this photo into a magical fantasy scene with ethereal lighting, mystical atmosphere, sparkling particles, enchanted colors, and surreal elements. Add fantasy elements like glowing effects or magical ambiance while maintaining the subject''s essence.',
3, '["ethereal lighting", "mystical atmosphere", "sparkling particles"]'::jsonb),

('Professional Portraits', 'Studio-quality professional headshots', 'New',
'Convert this photo into a professional studio-quality portrait: enhance skin retouching, add professional studio lighting, optimize composition, clean background, improve sharpness, and create a polished corporate headshot look suitable for LinkedIn or business use.',
4, '["professional studio lighting", "skin retouching", "clean background"]'::jsonb),

('Anime Style', 'Convert photos to anime art style', 'Popular',
'Transform this photo into anime art style with characteristic large expressive eyes, smooth cel-shaded coloring, clean line art, vibrant colors, and typical anime aesthetic. Maintain the person''s distinctive features while applying Japanese animation style.',
5, '["large expressive eyes", "cel-shaded coloring", "vibrant colors"]'::jsonb),

('Cinematic Looks', 'Hollywood movie-inspired color grading', 'Trending',
'Apply Hollywood cinematic color grading to this photo: add dramatic teal and orange tones, enhance contrast, create film-like depth, add subtle lens flare effects, and achieve a professional movie poster aesthetic with moody atmospheric lighting.',
6, '["teal and orange tones", "enhanced contrast", "moody atmospheric lighting"]'::jsonb);