-- PHASE 1: CRITICAL SECURITY FIXES FOR CREDIT SYSTEM

-- 1.1: Revoke public access to add_credits function
-- This prevents users from calling it directly from frontend
REVOKE EXECUTE ON FUNCTION public.add_credits FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.add_credits FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.add_credits FROM anon;

-- 1.2: Update add_credits to only allow service_role and admin
CREATE OR REPLACE FUNCTION public.add_credits(
  _user_id uuid,
  _amount integer,
  _transaction_type text,
  _description text DEFAULT NULL,
  _reference_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Security check: Only service_role (edge functions) or admins can call this
  IF current_setting('request.jwt.claims', true)::json->>'role' != 'service_role' AND 
     NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Only system or admin can add credits';
  END IF;

  -- Insert or update user_credits
  INSERT INTO public.user_credits (user_id, total_credits, used_credits)
  VALUES (_user_id, _amount, 0)
  ON CONFLICT (user_id)
  DO UPDATE SET 
    total_credits = user_credits.total_credits + _amount,
    updated_at = now();
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (user_id, amount, transaction_type, description, reference_id)
  VALUES (_user_id, _amount, _transaction_type, _description, _reference_id);
END;
$$;

-- 1.3: Update deduct_credit to only allow service_role
REVOKE EXECUTE ON FUNCTION public.deduct_credit FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.deduct_credit FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.deduct_credit FROM anon;

CREATE OR REPLACE FUNCTION public.deduct_credit(
  _user_id uuid,
  _amount integer,
  _reference_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_balance INTEGER;
BEGIN
  -- Security check: Only service_role can call this
  IF current_setting('request.jwt.claims', true)::json->>'role' != 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized: Only system can deduct credits';
  END IF;

  -- Get current balance
  SELECT (total_credits - used_credits) INTO current_balance
  FROM public.user_credits
  WHERE user_id = _user_id
  FOR UPDATE;
  
  -- Check if user has enough credits
  IF current_balance IS NULL OR current_balance < _amount THEN
    RETURN FALSE;
  END IF;
  
  -- Deduct credits
  UPDATE public.user_credits
  SET used_credits = used_credits + _amount,
      updated_at = now()
  WHERE user_id = _user_id;
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (user_id, amount, transaction_type, reference_id)
  VALUES (_user_id, -_amount, 'usage', _reference_id);
  
  RETURN TRUE;
END;
$$;

-- 1.4: Create function to notify all admins
CREATE OR REPLACE FUNCTION public.notify_admins(
  _title text,
  _message text,
  _type text DEFAULT 'info',
  _reference_type text DEFAULT NULL,
  _reference_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id UUID;
BEGIN
  -- Send notification to all admins
  FOR admin_id IN 
    SELECT user_id FROM public.user_roles WHERE role = 'admin'
  LOOP
    PERFORM send_notification(
      admin_id,
      _title,
      _message,
      _type,
      _reference_type,
      _reference_id
    );
  END LOOP;
END;
$$;

-- Grant execute to authenticated for notify_admins (will be called from edge functions)
GRANT EXECUTE ON FUNCTION public.notify_admins TO service_role;