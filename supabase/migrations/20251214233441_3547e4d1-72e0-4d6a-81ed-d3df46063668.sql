
-- Add featured badges column to user_badges
ALTER TABLE public.user_badges ADD COLUMN IF NOT EXISTS is_featured boolean DEFAULT false;

-- Create daily login bonus tracking table
CREATE TABLE IF NOT EXISTS public.daily_login_bonus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  claim_date date NOT NULL DEFAULT CURRENT_DATE,
  streak_day integer NOT NULL DEFAULT 1,
  credits_earned integer NOT NULL DEFAULT 1,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, claim_date)
);

-- Enable RLS
ALTER TABLE public.daily_login_bonus ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view own login bonus" ON public.daily_login_bonus
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own login bonus" ON public.daily_login_bonus
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Function to calculate bonus based on streak
CREATE OR REPLACE FUNCTION public.get_streak_bonus(streak_days integer)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  -- Bonus increases with streak: day 1-2: 1, day 3-4: 2, day 5-6: 3, day 7+: 5
  IF streak_days >= 7 THEN
    RETURN 5;
  ELSIF streak_days >= 5 THEN
    RETURN 3;
  ELSIF streak_days >= 3 THEN
    RETURN 2;
  ELSE
    RETURN 1;
  END IF;
END;
$$;

-- Function to claim daily login bonus
CREATE OR REPLACE FUNCTION public.claim_daily_login_bonus(_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _streak_days integer;
  _bonus_credits integer;
  _already_claimed boolean;
  _last_claim_date date;
BEGIN
  -- Check if already claimed today
  SELECT EXISTS(
    SELECT 1 FROM daily_login_bonus 
    WHERE user_id = _user_id AND claim_date = CURRENT_DATE
  ) INTO _already_claimed;
  
  IF _already_claimed THEN
    RETURN json_build_object('success', false, 'message', 'Already claimed today');
  END IF;
  
  -- Get last claim date
  SELECT claim_date INTO _last_claim_date
  FROM daily_login_bonus
  WHERE user_id = _user_id
  ORDER BY claim_date DESC
  LIMIT 1;
  
  -- Calculate streak
  IF _last_claim_date = CURRENT_DATE - 1 THEN
    -- Continue streak
    SELECT streak_days + 1 INTO _streak_days
    FROM user_xp WHERE user_id = _user_id;
    _streak_days := COALESCE(_streak_days, 1);
  ELSE
    -- Reset streak
    _streak_days := 1;
  END IF;
  
  -- Get streak from user_xp (more reliable)
  SELECT COALESCE(streak_days, 1) INTO _streak_days
  FROM user_xp WHERE user_id = _user_id;
  
  _streak_days := COALESCE(_streak_days, 1);
  
  -- Calculate bonus
  _bonus_credits := get_streak_bonus(_streak_days);
  
  -- Record the claim
  INSERT INTO daily_login_bonus (user_id, claim_date, streak_day, credits_earned)
  VALUES (_user_id, CURRENT_DATE, _streak_days, _bonus_credits);
  
  -- Add credits
  PERFORM add_credits(_user_id, _bonus_credits, 'daily_login', 
    format('Daily login bonus (Day %s streak)', _streak_days));
  
  -- Send notification
  PERFORM send_notification(
    _user_id,
    '🎁 Phần thưởng đăng nhập!',
    format('Bạn nhận được %s credits! Chuỗi đăng nhập: %s ngày', _bonus_credits, _streak_days),
    'reward',
    'daily_login',
    NULL
  );
  
  RETURN json_build_object(
    'success', true,
    'credits_earned', _bonus_credits,
    'streak_days', _streak_days,
    'next_bonus', get_streak_bonus(_streak_days + 1)
  );
END;
$$;

-- Update user_badges RLS to allow featuring
CREATE POLICY "Users can feature their badges" ON public.user_badges
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
