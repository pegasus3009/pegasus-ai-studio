-- Add avatar_url column to ai_assistant_config
ALTER TABLE public.ai_assistant_config 
ADD COLUMN IF NOT EXISTS avatar_url text DEFAULT NULL;