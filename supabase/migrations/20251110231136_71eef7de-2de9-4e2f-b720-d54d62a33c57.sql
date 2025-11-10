-- Fix quota manipulation vulnerability
-- Drop the overly permissive UPDATE policy that allows users to modify their quota
DROP POLICY IF EXISTS "Users can update their own usage" ON public.daily_usage;

-- Edge functions use service_role which bypasses RLS, so they can still update
-- Regular users should NOT be able to update this table from the client at all
-- Only SELECT and INSERT are safe for users

-- Keep the existing safe policies (SELECT and INSERT)
-- These should already exist but listing them for clarity:
-- "Users can view their own usage" - FOR SELECT - SAFE
-- "Users can insert their own usage" - FOR INSERT - SAFE

-- Optional: Create audit log table to track quota changes
CREATE TABLE IF NOT EXISTS public.quota_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  change_type text NOT NULL,
  old_value integer,
  new_value integer,
  changed_by text NOT NULL,
  changed_at timestamp with time zone NOT NULL DEFAULT now(),
  reason text
);

-- Enable RLS on audit log
ALTER TABLE public.quota_audit_log ENABLE ROW LEVEL SECURITY;

-- Only admins can view audit logs
CREATE POLICY "Admins can view quota audit logs"
ON public.quota_audit_log
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Create a trigger to log quota changes
CREATE OR REPLACE FUNCTION public.log_quota_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'UPDATE' AND OLD.extra_quota != NEW.extra_quota) THEN
    INSERT INTO quota_audit_log (user_id, change_type, old_value, new_value, changed_by, reason)
    VALUES (
      NEW.user_id,
      'quota_update',
      OLD.extra_quota,
      NEW.extra_quota,
      COALESCE(current_setting('request.jwt.claims', true)::json->>'sub', 'system'),
      'Automatic quota change detection'
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Add trigger to daily_usage table
DROP TRIGGER IF EXISTS quota_change_audit ON public.daily_usage;
CREATE TRIGGER quota_change_audit
  AFTER UPDATE ON public.daily_usage
  FOR EACH ROW
  EXECUTE FUNCTION public.log_quota_change();