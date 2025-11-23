-- Add character_lock_enabled field to saved_collections table
ALTER TABLE public.saved_collections 
ADD COLUMN IF NOT EXISTS character_lock_enabled BOOLEAN DEFAULT false;