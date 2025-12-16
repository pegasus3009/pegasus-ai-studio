-- Add columns for tracking trend sources and approval status
ALTER TABLE public.trend_templates 
ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'manual',
ADD COLUMN IF NOT EXISTS source_url TEXT,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active',
ADD COLUMN IF NOT EXISTS original_prompt TEXT,
ADD COLUMN IF NOT EXISTS fetched_at TIMESTAMP WITH TIME ZONE;

-- Create index for status filtering
CREATE INDEX IF NOT EXISTS idx_trend_templates_status ON public.trend_templates(status);
CREATE INDEX IF NOT EXISTS idx_trend_templates_source ON public.trend_templates(source);