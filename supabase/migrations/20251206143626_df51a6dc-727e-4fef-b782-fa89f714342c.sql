-- Create table to track daily credit claims
CREATE TABLE IF NOT EXISTS public.daily_free_credits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  claim_date DATE NOT NULL DEFAULT CURRENT_DATE,
  credits_claimed INTEGER NOT NULL DEFAULT 3,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, claim_date)
);

-- Enable RLS
ALTER TABLE public.daily_free_credits ENABLE ROW LEVEL SECURITY;

-- Users can view their own claims
CREATE POLICY "Users can view own daily claims"
ON public.daily_free_credits
FOR SELECT
USING (auth.uid() = user_id);

-- Users can insert their own claims
CREATE POLICY "Users can insert own daily claims"
ON public.daily_free_credits
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Update the claim_daily_credits function to give 3 credits instead of 5
CREATE OR REPLACE FUNCTION public.claim_daily_credits(_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  already_claimed BOOLEAN;
  daily_amount INTEGER := 3;  -- Changed from 5 to 3
BEGIN
  -- Check if already claimed today
  SELECT EXISTS(
    SELECT 1 FROM daily_free_credits 
    WHERE user_id = _user_id AND claim_date = CURRENT_DATE
  ) INTO already_claimed;
  
  IF already_claimed THEN
    RETURN jsonb_build_object('success', false, 'message', 'Already claimed today');
  END IF;
  
  -- Record the claim
  INSERT INTO daily_free_credits (user_id, claim_date, credits_claimed)
  VALUES (_user_id, CURRENT_DATE, daily_amount);
  
  -- Add credits
  PERFORM add_credits(_user_id, daily_amount, 'daily', 'Daily free credits');
  
  RETURN jsonb_build_object('success', true, 'credits_added', daily_amount);
END;
$function$;