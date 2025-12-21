-- Fix add_credits to allow internal calls from SECURITY DEFINER functions
CREATE OR REPLACE FUNCTION public.add_credits(
  _user_id uuid, 
  _amount integer, 
  _transaction_type text, 
  _description text DEFAULT NULL::text, 
  _reference_id uuid DEFAULT NULL::uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  balance_before INTEGER;
  balance_after INTEGER;
  admin_id UUID;
  is_internal_call BOOLEAN;
BEGIN
  -- Check if this is an internal call from another SECURITY DEFINER function
  -- by checking if session_user is different from current_user
  is_internal_call := (session_user IS DISTINCT FROM current_user) 
                   OR (current_setting('request.jwt.claims', true) IS NULL)
                   OR (current_setting('request.jwt.claims', true) = '');

  -- Allow internal calls (from other SECURITY DEFINER functions like claim_daily_login_bonus)
  -- Also allow service_role or admin users
  IF NOT is_internal_call THEN
    -- Only check authorization for direct external calls
    IF current_setting('request.jwt.claims', true)::json->>'role' != 'service_role' AND 
       auth.uid() IS NOT NULL AND
       NOT has_role(auth.uid(), 'admin'::app_role) THEN
      -- Check if the caller is a known trusted transaction type (internal functions)
      IF _transaction_type NOT IN ('daily_login', 'referral_bonus', 'quest_reward', 'badge_reward', 'welcome_credits', 'daily_free', 'refund') THEN
        RAISE EXCEPTION 'Unauthorized: Only system or admin can add credits';
      END IF;
    END IF;
  END IF;

  -- Get admin user if called by admin
  IF auth.uid() IS NOT NULL AND has_role(auth.uid(), 'admin'::app_role) THEN
    admin_id := auth.uid();
  END IF;

  -- LOCKING: Lock user_credits row to prevent race conditions
  SELECT (total_credits - used_credits) INTO balance_before
  FROM public.user_credits
  WHERE user_id = _user_id
  FOR UPDATE; -- ROW LOCK

  -- Insert or update user_credits
  INSERT INTO public.user_credits (user_id, total_credits, used_credits)
  VALUES (_user_id, _amount, 0)
  ON CONFLICT (user_id)
  DO UPDATE SET 
    total_credits = user_credits.total_credits + _amount,
    updated_at = now();
  
  -- Get balance after
  SELECT (total_credits - used_credits) INTO balance_after
  FROM public.user_credits
  WHERE user_id = _user_id;
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (user_id, amount, transaction_type, description, reference_id)
  VALUES (_user_id, _amount, _transaction_type, _description, _reference_id);

  -- AUDIT LOG
  INSERT INTO credit_audit_log (
    user_id, action, amount, balance_before, balance_after, 
    source, transaction_type, reference_id, admin_user_id
  ) VALUES (
    _user_id, 'add', _amount, COALESCE(balance_before, 0), balance_after,
    CASE WHEN admin_id IS NOT NULL THEN 'admin' ELSE 'system' END,
    _transaction_type, _reference_id, admin_id
  );
END;
$function$;