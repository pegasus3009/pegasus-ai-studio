-- Create weekly leaderboard history table
CREATE TABLE public.weekly_leaderboard_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start DATE NOT NULL,
  week_end DATE NOT NULL,
  user_id UUID NOT NULL,
  rank INTEGER NOT NULL,
  total_xp INTEGER NOT NULL,
  xp_earned_this_week INTEGER NOT NULL DEFAULT 0,
  reward_xp INTEGER NOT NULL DEFAULT 0,
  reward_credits INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.weekly_leaderboard_history ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Anyone can view leaderboard history"
ON public.weekly_leaderboard_history
FOR SELECT
USING (true);

CREATE POLICY "System can insert leaderboard history"
ON public.weekly_leaderboard_history
FOR INSERT
WITH CHECK (true);

-- Add xp_earned_this_week to user_xp table
ALTER TABLE public.user_xp ADD COLUMN IF NOT EXISTS xp_earned_this_week INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.user_xp ADD COLUMN IF NOT EXISTS last_week_reset DATE;

-- Function to get weekly leaderboard
CREATE OR REPLACE FUNCTION public.get_weekly_leaderboard(_limit INTEGER DEFAULT 10)
RETURNS TABLE (
  user_id UUID,
  display_name TEXT,
  avatar_url TEXT,
  total_xp INTEGER,
  xp_earned_this_week INTEGER,
  current_level INTEGER,
  badge_count BIGINT,
  rank BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    ux.user_id,
    COALESCE(p.full_name, 'User') as display_name,
    p.avatar_url,
    ux.total_xp,
    ux.xp_earned_this_week,
    ux.current_level,
    (SELECT COUNT(*) FROM user_badges ub WHERE ub.user_id = ux.user_id) as badge_count,
    ROW_NUMBER() OVER (ORDER BY ux.xp_earned_this_week DESC, ux.total_xp DESC) as rank
  FROM user_xp ux
  LEFT JOIN profiles p ON p.id = ux.user_id
  WHERE ux.xp_earned_this_week > 0
  ORDER BY ux.xp_earned_this_week DESC, ux.total_xp DESC
  LIMIT _limit;
END;
$$;

-- Function to process weekly rewards and reset
CREATE OR REPLACE FUNCTION public.process_weekly_leaderboard_reset()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _week_start DATE;
  _week_end DATE;
  _user RECORD;
  _rank INTEGER := 0;
  _reward_xp INTEGER;
  _reward_credits INTEGER;
  _processed_count INTEGER := 0;
BEGIN
  -- Calculate week boundaries
  _week_end := CURRENT_DATE - 1;
  _week_start := _week_end - 6;
  
  -- Check if already processed this week
  IF EXISTS (
    SELECT 1 FROM weekly_leaderboard_history 
    WHERE week_end = _week_end
    LIMIT 1
  ) THEN
    RETURN json_build_object('success', false, 'message', 'Already processed this week');
  END IF;
  
  -- Process top 10 users
  FOR _user IN 
    SELECT 
      ux.user_id,
      ux.total_xp,
      ux.xp_earned_this_week
    FROM user_xp ux
    WHERE ux.xp_earned_this_week > 0
    ORDER BY ux.xp_earned_this_week DESC, ux.total_xp DESC
    LIMIT 10
  LOOP
    _rank := _rank + 1;
    
    -- Calculate rewards based on rank
    CASE _rank
      WHEN 1 THEN _reward_xp := 500; _reward_credits := 50;
      WHEN 2 THEN _reward_xp := 300; _reward_credits := 30;
      WHEN 3 THEN _reward_xp := 200; _reward_credits := 20;
      WHEN 4 THEN _reward_xp := 100; _reward_credits := 10;
      WHEN 5 THEN _reward_xp := 100; _reward_credits := 10;
      ELSE _reward_xp := 50; _reward_credits := 5;
    END CASE;
    
    -- Save to history
    INSERT INTO weekly_leaderboard_history (
      week_start, week_end, user_id, rank, total_xp, 
      xp_earned_this_week, reward_xp, reward_credits
    ) VALUES (
      _week_start, _week_end, _user.user_id, _rank, _user.total_xp,
      _user.xp_earned_this_week, _reward_xp, _reward_credits
    );
    
    -- Grant XP reward
    UPDATE user_xp 
    SET total_xp = total_xp + _reward_xp
    WHERE user_id = _user.user_id;
    
    -- Grant credits reward
    UPDATE user_credits 
    SET total_credits = total_credits + _reward_credits
    WHERE user_id = _user.user_id;
    
    -- Send notification
    INSERT INTO notifications (user_id, type, title, message)
    VALUES (
      _user.user_id,
      'achievement',
      'Phần thưởng Leaderboard tuần!',
      'Chúc mừng! Bạn đạt hạng ' || _rank || ' tuần này và nhận được ' || 
      _reward_xp || ' XP + ' || _reward_credits || ' credits!'
    );
    
    _processed_count := _processed_count + 1;
  END LOOP;
  
  -- Reset weekly XP for all users
  UPDATE user_xp 
  SET xp_earned_this_week = 0, last_week_reset = CURRENT_DATE;
  
  RETURN json_build_object(
    'success', true, 
    'processed_count', _processed_count,
    'week_start', _week_start,
    'week_end', _week_end
  );
END;
$$;

-- Update add_user_xp to track weekly XP
CREATE OR REPLACE FUNCTION public.add_user_xp(_user_id UUID, _xp_amount INTEGER, _source TEXT DEFAULT NULL)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _current_xp INTEGER;
  _current_level INTEGER;
  _new_xp INTEGER;
  _new_level INTEGER;
  _level_up BOOLEAN := false;
BEGIN
  -- Get or create user XP record
  INSERT INTO user_xp (user_id, total_xp, current_level, xp_earned_this_week)
  VALUES (_user_id, 0, 1, 0)
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Get current values
  SELECT total_xp, current_level INTO _current_xp, _current_level
  FROM user_xp WHERE user_id = _user_id;
  
  -- Calculate new values
  _new_xp := _current_xp + _xp_amount;
  _new_level := GREATEST(1, FLOOR(SQRT(_new_xp / 100.0))::INTEGER + 1);
  _level_up := _new_level > _current_level;
  
  -- Update XP and weekly XP
  UPDATE user_xp 
  SET 
    total_xp = _new_xp, 
    current_level = _new_level,
    xp_earned_this_week = xp_earned_this_week + _xp_amount,
    updated_at = now()
  WHERE user_id = _user_id;
  
  RETURN json_build_object(
    'new_xp', _new_xp,
    'new_level', _new_level,
    'level_up', _level_up,
    'xp_added', _xp_amount
  );
END;
$$;