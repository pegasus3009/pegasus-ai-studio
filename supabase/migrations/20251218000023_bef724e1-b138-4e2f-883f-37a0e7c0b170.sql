-- Add reference_image_url column to ai_assistant_config table
ALTER TABLE public.ai_assistant_config 
ADD COLUMN IF NOT EXISTS reference_image_url TEXT DEFAULT NULL;