-- Fix deduct_credit function to prevent negative balance with proper locking
CREATE OR REPLACE FUNCTION public.deduct_credit(_user_id uuid, _amount integer, _reference_id uuid DEFAULT NULL::uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  current_balance INTEGER;
  balance_before INTEGER;
  balance_after INTEGER;
  admin_id UUID;
BEGIN
  -- SECURITY: Only service_role or admins can call this
  IF current_setting('request.jwt.claims', true)::json->>'role' != 'service_role' AND 
     NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Only system or admin can deduct credits';
  END IF;

  -- Get admin user if called by admin
  IF has_role(auth.uid(), 'admin'::app_role) THEN
    admin_id := auth.uid();
  END IF;

  -- CRITICAL: Lock row and check balance atomically using FOR UPDATE NOWAIT
  -- This prevents race conditions by locking the row immediately
  BEGIN
    SELECT (total_credits - used_credits) INTO current_balance
    FROM public.user_credits
    WHERE user_id = _user_id
    FOR UPDATE NOWAIT; -- Immediate lock, fail fast if already locked
  EXCEPTION WHEN OTHERS THEN
    -- If we can't get the lock, return false (concurrent request in progress)
    RAISE WARNING 'Could not acquire lock for user %, likely concurrent request', _user_id;
    RETURN FALSE;
  END;
  
  balance_before := COALESCE(current_balance, 0);
  
  -- STRICT CHECK: Must have enough credits (>= amount, not just > 0)
  IF balance_before < _amount THEN
    RAISE WARNING 'Insufficient credits for user %: has %, needs %', _user_id, balance_before, _amount;
    RETURN FALSE;
  END IF;
  
  -- Deduct credits only if balance allows
  UPDATE public.user_credits
  SET used_credits = used_credits + _amount,
      updated_at = now()
  WHERE user_id = _user_id
    AND (total_credits - used_credits) >= _amount; -- Double-check in UPDATE
  
  -- Verify the update happened
  IF NOT FOUND THEN
    RAISE WARNING 'Credit deduction failed for user % - concurrent modification detected', _user_id;
    RETURN FALSE;
  END IF;
  
  -- Get balance after
  SELECT (total_credits - used_credits) INTO balance_after
  FROM public.user_credits
  WHERE user_id = _user_id;
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (user_id, amount, transaction_type, reference_id)
  VALUES (_user_id, -_amount, 'usage', _reference_id);

  -- AUDIT LOG
  INSERT INTO credit_audit_log (
    user_id, action, amount, balance_before, balance_after,
    source, transaction_type, reference_id, admin_user_id
  ) VALUES (
    _user_id, 'deduct', _amount, balance_before, balance_after,
    CASE WHEN admin_id IS NOT NULL THEN 'admin' ELSE 'system' END,
    'usage', _reference_id, admin_id
  );
  
  RETURN TRUE;
END;
$function$;

-- Reset negative credit balances (set used_credits to total_credits)
UPDATE public.user_credits 
SET used_credits = total_credits,
    updated_at = now()
WHERE (total_credits - used_credits) < 0;

-- Log the reset
INSERT INTO credit_audit_log (user_id, action, amount, balance_before, balance_after, source, transaction_type)
SELECT 
  user_id,
  'reset_negative',
  ABS(total_credits - used_credits - (SELECT used_credits FROM user_credits uc2 WHERE uc2.user_id = user_credits.user_id)),
  total_credits - used_credits,
  0,
  'system',
  'negative_balance_reset'
FROM user_credits
WHERE (total_credits - used_credits) < 0;