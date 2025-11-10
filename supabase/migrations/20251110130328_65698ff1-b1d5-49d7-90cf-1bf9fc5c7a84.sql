-- Create custom_style_presets table for user's personal style library
CREATE TABLE public.custom_style_presets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.custom_style_presets ENABLE ROW LEVEL SECURITY;

-- Users can view their own custom styles
CREATE POLICY "Users can view their own custom styles"
ON public.custom_style_presets
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own custom styles
CREATE POLICY "Users can insert their own custom styles"
ON public.custom_style_presets
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can update their own custom styles
CREATE POLICY "Users can update their own custom styles"
ON public.custom_style_presets
FOR UPDATE
USING (auth.uid() = user_id);

-- Users can delete their own custom styles
CREATE POLICY "Users can delete their own custom styles"
ON public.custom_style_presets
FOR DELETE
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_custom_style_presets_updated_at
BEFORE UPDATE ON public.custom_style_presets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();