-- Add daily free credits system
CREATE TABLE IF NOT EXISTS public.daily_free_credits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  claim_date DATE NOT NULL DEFAULT CURRENT_DATE,
  credits_claimed INTEGER NOT NULL DEFAULT 5,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, claim_date)
);

ALTER TABLE public.daily_free_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own daily credits"
  ON public.daily_free_credits FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can claim their own daily credits"
  ON public.daily_free_credits FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Function to claim daily free credits
CREATE OR REPLACE FUNCTION public.claim_daily_credits(_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  already_claimed BOOLEAN;
  daily_amount INTEGER := 5;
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
$$;