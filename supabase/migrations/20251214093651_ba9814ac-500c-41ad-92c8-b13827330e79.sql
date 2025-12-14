-- Fix security issue: payment_settings table exposes sensitive data to all authenticated users
-- Drop the permissive policy that allows all authenticated users to view payment settings
DROP POLICY IF EXISTS "Authenticated users can view enabled payment settings" ON public.payment_settings;

-- Create a secure RPC function for checkout that only returns sanitized payment info
CREATE OR REPLACE FUNCTION public.get_public_payment_methods()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only return non-sensitive information needed for payment display
  RETURN (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'payment_method', payment_method,
          'instructions', instructions,
          'is_enabled', is_enabled
        )
      ),
      '[]'::jsonb
    )
    FROM payment_settings
    WHERE is_enabled = true
  );
END;
$$;

-- Fix security issue: get_user_credit_balance allows any user to query any other user's balance
-- Add authorization check to the function
CREATE OR REPLACE FUNCTION public.get_user_credit_balance(_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  balance INTEGER;
BEGIN
  -- Authorization check: users can only view their own balance, admins can view any
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: Authentication required';
  END IF;
  
  IF auth.uid() != _user_id AND NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Cannot view other users credit balance';
  END IF;

  SELECT (total_credits - used_credits) INTO balance
  FROM public.user_credits
  WHERE user_id = _user_id;
  
  RETURN COALESCE(balance, 0);
END;
$$;