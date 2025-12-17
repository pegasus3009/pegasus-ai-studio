CREATE OR REPLACE FUNCTION public.get_user_credit_balance(_user_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  balance INTEGER;
  jwt_role TEXT;
BEGIN
  -- Get JWT role to check if it's service_role
  jwt_role := COALESCE(current_setting('request.jwt.claims', true)::json->>'role', '');
  
  -- Service role can access any balance (used by edge functions)
  IF jwt_role = 'service_role' THEN
    SELECT (total_credits - used_credits) INTO balance
    FROM public.user_credits
    WHERE user_id = _user_id;
    
    RETURN COALESCE(balance, 0);
  END IF;

  -- For regular users, require authentication
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: Authentication required';
  END IF;
  
  -- Users can only view their own balance, admins can view any
  IF auth.uid() != _user_id AND NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Cannot view other users credit balance';
  END IF;

  SELECT (total_credits - used_credits) INTO balance
  FROM public.user_credits
  WHERE user_id = _user_id;
  
  RETURN COALESCE(balance, 0);
END;
$function$;