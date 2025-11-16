-- Create prompt cache table for storing frequently used prompts
CREATE TABLE IF NOT EXISTS public.prompt_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operation TEXT NOT NULL,
  prompt_hash TEXT NOT NULL,
  cached_prompt TEXT NOT NULL,
  metadata JSONB,
  hit_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT (now() + INTERVAL '7 days')
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_prompt_cache_hash ON public.prompt_cache(prompt_hash);
CREATE INDEX IF NOT EXISTS idx_prompt_cache_operation ON public.prompt_cache(operation);
CREATE INDEX IF NOT EXISTS idx_prompt_cache_expires ON public.prompt_cache(expires_at);

-- Enable RLS
ALTER TABLE public.prompt_cache ENABLE ROW LEVEL SECURITY;

-- Allow everyone to read cached prompts (public cache)
CREATE POLICY "Anyone can read prompt cache"
  ON public.prompt_cache
  FOR SELECT
  USING (true);

-- Only system can write to cache (admin only)
CREATE POLICY "Only system can write to cache"
  ON public.prompt_cache
  FOR INSERT
  WITH CHECK (false);

CREATE POLICY "Only system can update cache"
  ON public.prompt_cache
  FOR UPDATE
  USING (false);

-- Function to update timestamp
CREATE OR REPLACE FUNCTION update_prompt_cache_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for updating timestamp
CREATE TRIGGER update_prompt_cache_timestamp_trigger
  BEFORE UPDATE ON public.prompt_cache
  FOR EACH ROW
  EXECUTE FUNCTION update_prompt_cache_timestamp();

-- Function to clean expired cache
CREATE OR REPLACE FUNCTION clean_expired_prompt_cache()
RETURNS void AS $$
BEGIN
  DELETE FROM public.prompt_cache
  WHERE expires_at < now();
END;
$$ LANGUAGE plpgsql;