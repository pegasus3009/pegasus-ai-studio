-- Create table for saved manga scripts
CREATE TABLE public.saved_manga_scripts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  story_prompt TEXT,
  panels_data JSONB,
  art_style TEXT,
  color_mode TEXT DEFAULT 'color',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for saved manga characters
CREATE TABLE public.saved_manga_characters (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  reference_image_url TEXT,
  traits JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.saved_manga_scripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_manga_characters ENABLE ROW LEVEL SECURITY;

-- RLS policies for scripts
CREATE POLICY "Users can view their own scripts" 
ON public.saved_manga_scripts 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own scripts" 
ON public.saved_manga_scripts 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own scripts" 
ON public.saved_manga_scripts 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own scripts" 
ON public.saved_manga_scripts 
FOR DELETE 
USING (auth.uid() = user_id);

-- RLS policies for characters
CREATE POLICY "Users can view their own characters" 
ON public.saved_manga_characters 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own characters" 
ON public.saved_manga_characters 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own characters" 
ON public.saved_manga_characters 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own characters" 
ON public.saved_manga_characters 
FOR DELETE 
USING (auth.uid() = user_id);

-- Add updated_at trigger
CREATE TRIGGER update_saved_manga_scripts_updated_at
BEFORE UPDATE ON public.saved_manga_scripts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_saved_manga_characters_updated_at
BEFORE UPDATE ON public.saved_manga_characters
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();