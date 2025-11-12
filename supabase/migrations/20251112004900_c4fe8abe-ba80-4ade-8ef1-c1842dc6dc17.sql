-- Create creative_styles table for user-submitted styles
CREATE TABLE IF NOT EXISTS public.creative_styles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  prompt TEXT NOT NULL,
  image_url TEXT NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.creative_styles ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view approved styles"
  ON public.creative_styles
  FOR SELECT
  USING (is_approved = true OR auth.uid() = user_id);

CREATE POLICY "Users can insert their own styles"
  ON public.creative_styles
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending styles"
  ON public.creative_styles
  FOR UPDATE
  USING (auth.uid() = user_id AND is_approved = false);

CREATE POLICY "Admins can view all styles"
  ON public.creative_styles
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update all styles"
  ON public.creative_styles
  FOR UPDATE
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete styles"
  ON public.creative_styles
  FOR DELETE
  USING (has_role(auth.uid(), 'admin'));

-- Create creative_style_usage table to track when users use styles
CREATE TABLE IF NOT EXISTS public.creative_style_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  style_id UUID NOT NULL REFERENCES public.creative_styles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.creative_style_usage ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own usage"
  ON public.creative_style_usage
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own usage"
  ON public.creative_style_usage
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all usage"
  ON public.creative_style_usage
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'));

-- Function to handle style usage and credit reward
CREATE OR REPLACE FUNCTION public.handle_creative_style_usage()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  creator_id UUID;
BEGIN
  -- Get the creator of the style
  SELECT user_id INTO creator_id
  FROM public.creative_styles
  WHERE id = NEW.style_id;
  
  -- Only reward if the user is not the creator
  IF creator_id IS NOT NULL AND creator_id != NEW.user_id THEN
    -- Add 1 credit to creator
    PERFORM add_credits(creator_id, 1, 'creative_style_usage', 'Credit from creative style usage', NEW.id);
  END IF;
  
  -- Increment usage count
  UPDATE public.creative_styles
  SET usage_count = usage_count + 1,
      updated_at = now()
  WHERE id = NEW.style_id;
  
  RETURN NEW;
END;
$$;

-- Create trigger for style usage
CREATE TRIGGER on_creative_style_usage
  AFTER INSERT ON public.creative_style_usage
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_creative_style_usage();

-- Create index for better performance
CREATE INDEX idx_creative_styles_approved ON public.creative_styles(is_approved);
CREATE INDEX idx_creative_styles_featured ON public.creative_styles(is_featured);
CREATE INDEX idx_creative_styles_usage_count ON public.creative_styles(usage_count DESC);
CREATE INDEX idx_creative_styles_created_at ON public.creative_styles(created_at DESC);
CREATE INDEX idx_creative_style_usage_style_id ON public.creative_style_usage(style_id);