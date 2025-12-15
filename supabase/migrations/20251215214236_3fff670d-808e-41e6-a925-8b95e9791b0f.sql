-- Create table for feature activity and error logging
CREATE TABLE public.feature_activity_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  feature_name TEXT NOT NULL,
  action TEXT NOT NULL, -- 'generate', 'error', 'report'
  status TEXT NOT NULL DEFAULT 'success', -- 'success', 'error', 'reported'
  error_type TEXT, -- 'content_policy', 'rate_limit', 'credits', 'timeout', 'region', 'unknown'
  error_message TEXT,
  error_suggestion TEXT,
  prompt TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolved_by UUID REFERENCES auth.users(id),
  admin_notes TEXT
);

-- Create indexes for efficient queries
CREATE INDEX idx_feature_activity_logs_user_id ON public.feature_activity_logs(user_id);
CREATE INDEX idx_feature_activity_logs_feature_name ON public.feature_activity_logs(feature_name);
CREATE INDEX idx_feature_activity_logs_status ON public.feature_activity_logs(status);
CREATE INDEX idx_feature_activity_logs_created_at ON public.feature_activity_logs(created_at DESC);
CREATE INDEX idx_feature_activity_logs_error_type ON public.feature_activity_logs(error_type) WHERE error_type IS NOT NULL;

-- Enable RLS
ALTER TABLE public.feature_activity_logs ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can insert their own logs"
ON public.feature_activity_logs FOR INSERT
WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE POLICY "Users can view their own logs"
ON public.feature_activity_logs FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all logs"
ON public.feature_activity_logs FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update logs"
ON public.feature_activity_logs FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete logs"
ON public.feature_activity_logs FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Function to log feature activity
CREATE OR REPLACE FUNCTION public.log_feature_activity(
  _user_id UUID,
  _feature_name TEXT,
  _action TEXT,
  _status TEXT DEFAULT 'success',
  _error_type TEXT DEFAULT NULL,
  _error_message TEXT DEFAULT NULL,
  _error_suggestion TEXT DEFAULT NULL,
  _prompt TEXT DEFAULT NULL,
  _metadata JSONB DEFAULT '{}'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  log_id UUID;
BEGIN
  INSERT INTO feature_activity_logs (
    user_id, feature_name, action, status, 
    error_type, error_message, error_suggestion, prompt, metadata
  ) VALUES (
    _user_id, _feature_name, _action, _status,
    _error_type, _error_message, _error_suggestion, _prompt, _metadata
  )
  RETURNING id INTO log_id;
  
  -- If it's a reported error, notify admins
  IF _action = 'report' OR (_status = 'error' AND _error_type IN ('content_policy', 'credits', 'unknown')) THEN
    PERFORM notify_admins(
      '🚨 Lỗi tính năng: ' || _feature_name,
      COALESCE(_error_message, 'Lỗi không xác định') || ' - ' || COALESCE(_error_suggestion, ''),
      'error',
      'feature_error',
      log_id
    );
  END IF;
  
  RETURN log_id;
END;
$$;