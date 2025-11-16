-- Add usage_count column to trend_templates if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'trend_templates' 
    AND column_name = 'usage_count'
  ) THEN
    ALTER TABLE public.trend_templates 
    ADD COLUMN usage_count integer NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Function to increment trend usage count
CREATE OR REPLACE FUNCTION public.increment_trend_usage(trend_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.trend_templates
  SET usage_count = usage_count + 1,
      updated_at = now()
  WHERE id = trend_id;
END;
$$;

-- Function to track creative style usage and increment count
CREATE OR REPLACE FUNCTION public.track_creative_style_usage(p_style_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Insert usage record
  INSERT INTO public.creative_style_usage (style_id, user_id)
  VALUES (p_style_id, p_user_id);
  
  -- Increment usage count
  UPDATE public.creative_styles
  SET usage_count = usage_count + 1,
      updated_at = now()
  WHERE id = p_style_id;
END;
$$;