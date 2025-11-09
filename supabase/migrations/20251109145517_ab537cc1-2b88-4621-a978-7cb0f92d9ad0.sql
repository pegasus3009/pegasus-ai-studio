-- Add daily usage tracking for image processing quotas
CREATE TABLE IF NOT EXISTS public.daily_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  images_processed INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, usage_date)
);

-- Enable Row Level Security
ALTER TABLE public.daily_usage ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own usage"
ON public.daily_usage
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own usage"
ON public.daily_usage
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own usage"
ON public.daily_usage
FOR UPDATE
USING (auth.uid() = user_id);

-- Create function to increment daily usage
CREATE OR REPLACE FUNCTION public.increment_daily_usage(_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_usage INTEGER;
BEGIN
  -- Insert or update daily usage
  INSERT INTO public.daily_usage (user_id, usage_date, images_processed)
  VALUES (_user_id, CURRENT_DATE, 1)
  ON CONFLICT (user_id, usage_date)
  DO UPDATE SET 
    images_processed = daily_usage.images_processed + 1,
    updated_at = now()
  RETURNING images_processed INTO current_usage;
  
  RETURN current_usage;
END;
$$;

-- Create function to get daily usage
CREATE OR REPLACE FUNCTION public.get_daily_usage(_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  usage INTEGER;
BEGIN
  SELECT COALESCE(images_processed, 0)
  INTO usage
  FROM public.daily_usage
  WHERE user_id = _user_id AND usage_date = CURRENT_DATE;
  
  RETURN COALESCE(usage, 0);
END;
$$;

-- Add trigger to update updated_at
CREATE TRIGGER update_daily_usage_updated_at
BEFORE UPDATE ON public.daily_usage
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();