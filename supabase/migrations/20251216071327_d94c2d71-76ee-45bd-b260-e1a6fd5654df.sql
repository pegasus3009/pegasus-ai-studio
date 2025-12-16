-- Create trend_fetch_logs table for tracking fetch activity
CREATE TABLE IF NOT EXISTS public.trend_fetch_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  fetched_count INTEGER DEFAULT 0,
  error_count INTEGER DEFAULT 0,
  started_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  status TEXT DEFAULT 'running',
  errors JSONB
);

-- Enable RLS
ALTER TABLE public.trend_fetch_logs ENABLE ROW LEVEL SECURITY;

-- Only admins can view logs
CREATE POLICY "Admins can view trend fetch logs"
ON public.trend_fetch_logs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Create index for faster queries
CREATE INDEX idx_trend_fetch_logs_source ON public.trend_fetch_logs(source);
CREATE INDEX idx_trend_fetch_logs_started_at ON public.trend_fetch_logs(started_at DESC);