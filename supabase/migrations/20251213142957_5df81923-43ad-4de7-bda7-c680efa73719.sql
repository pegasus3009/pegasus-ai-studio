-- Create table for storing generated fun maps
CREATE TABLE public.generated_fun_maps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  location TEXT NOT NULL,
  theme TEXT,
  style TEXT NOT NULL,
  quality TEXT NOT NULL DEFAULT 'HD',
  image_url TEXT NOT NULL,
  reference_image_url TEXT,
  extra_notes TEXT,
  analysis_data JSONB,
  credits_used INTEGER NOT NULL DEFAULT 2,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.generated_fun_maps ENABLE ROW LEVEL SECURITY;

-- Users can view their own maps
CREATE POLICY "Users can view their own maps"
ON public.generated_fun_maps
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own maps
CREATE POLICY "Users can insert their own maps"
ON public.generated_fun_maps
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own maps
CREATE POLICY "Users can delete their own maps"
ON public.generated_fun_maps
FOR DELETE
USING (auth.uid() = user_id);

-- Admins can view all maps
CREATE POLICY "Admins can view all maps"
ON public.generated_fun_maps
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for faster queries
CREATE INDEX idx_generated_fun_maps_user_id ON public.generated_fun_maps(user_id);
CREATE INDEX idx_generated_fun_maps_created_at ON public.generated_fun_maps(created_at DESC);