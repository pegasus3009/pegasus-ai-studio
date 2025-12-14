-- Function to get leaderboard data (public user stats only)
CREATE OR REPLACE FUNCTION public.get_xp_leaderboard(_limit INTEGER DEFAULT 10)
RETURNS TABLE(
  user_id UUID,
  display_name TEXT,
  avatar_url TEXT,
  total_xp INTEGER,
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
    ux.current_level,
    COALESCE(badge_counts.badge_count, 0) as badge_count,
    ROW_NUMBER() OVER (ORDER BY ux.total_xp DESC, ux.current_level DESC) as rank
  FROM user_xp ux
  LEFT JOIN profiles p ON p.id = ux.user_id
  LEFT JOIN (
    SELECT ub.user_id, COUNT(*) as badge_count
    FROM user_badges ub
    GROUP BY ub.user_id
  ) badge_counts ON badge_counts.user_id = ux.user_id
  ORDER BY ux.total_xp DESC, ux.current_level DESC
  LIMIT _limit;
END;
$$;

-- Function to check and unlock badges for a user
CREATE OR REPLACE FUNCTION public.check_and_unlock_badges(_user_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  badge_record RECORD;
  user_stats RECORD;
  badges_unlocked INTEGER := 0;
  unlocked_badges JSON[];
BEGIN
  -- Get user stats
  SELECT 
    COALESCE((SELECT COUNT(*) FROM processed_images WHERE user_id = _user_id), 0) as images_created,
    COALESCE((SELECT streak_days FROM user_xp WHERE user_id = _user_id), 0) as login_streak,
    COALESCE((SELECT current_level FROM user_xp WHERE user_id = _user_id), 1) as current_level,
    COALESCE((SELECT COUNT(DISTINCT trend_id) FROM processed_images WHERE user_id = _user_id AND trend_id IS NOT NULL), 0) as trends_used,
    COALESCE((SELECT COUNT(DISTINCT metadata->>'style') FROM processed_images WHERE user_id = _user_id AND metadata->>'style' IS NOT NULL), 0) as styles_used,
    COALESCE((SELECT COUNT(*) FROM processed_images WHERE user_id = _user_id AND operation_type = 'restore'), 0) as restorations,
    COALESCE((SELECT COUNT(*) FROM payment_transactions WHERE user_id = _user_id AND status = 'completed'), 0) as premium_purchases
  INTO user_stats;

  -- Check each badge
  FOR badge_record IN 
    SELECT b.* FROM badges b
    WHERE b.is_active = true
    AND NOT EXISTS (
      SELECT 1 FROM user_badges ub 
      WHERE ub.user_id = _user_id AND ub.badge_id = b.id
    )
  LOOP
    -- Check if requirement is met
    IF (
      (badge_record.requirement_type = 'images_created' AND user_stats.images_created >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'login_streak' AND user_stats.login_streak >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'level_reached' AND user_stats.current_level >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'trends_used' AND user_stats.trends_used >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'styles_used' AND user_stats.styles_used >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'restorations' AND user_stats.restorations >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'premium_member' AND user_stats.premium_purchases >= badge_record.requirement_value)
    ) THEN
      -- Unlock badge
      INSERT INTO user_badges (user_id, badge_id, notified)
      VALUES (_user_id, badge_record.id, false)
      ON CONFLICT (user_id, badge_id) DO NOTHING;
      
      -- Add XP for badge
      PERFORM add_user_xp(_user_id, badge_record.xp_reward, 'badge');
      
      badges_unlocked := badges_unlocked + 1;
    END IF;
  END LOOP;

  RETURN json_build_object(
    'success', true,
    'badges_unlocked', badges_unlocked,
    'stats', row_to_json(user_stats)
  );
END;
$$;

-- Function to update login streak
CREATE OR REPLACE FUNCTION public.update_login_streak(_user_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  last_activity DATE;
  current_streak INTEGER;
  new_streak INTEGER;
BEGIN
  -- Get current streak info
  SELECT last_activity_date, streak_days 
  INTO last_activity, current_streak
  FROM user_xp WHERE user_id = _user_id;

  -- Initialize if not exists
  IF last_activity IS NULL THEN
    INSERT INTO user_xp (user_id, streak_days, last_activity_date)
    VALUES (_user_id, 1, CURRENT_DATE)
    ON CONFLICT (user_id) DO UPDATE SET
      streak_days = 1,
      last_activity_date = CURRENT_DATE,
      updated_at = now();
    
    new_streak := 1;
  ELSIF last_activity = CURRENT_DATE THEN
    -- Already logged in today
    new_streak := current_streak;
  ELSIF last_activity = CURRENT_DATE - 1 THEN
    -- Consecutive day - increment streak
    new_streak := current_streak + 1;
    UPDATE user_xp SET
      streak_days = new_streak,
      last_activity_date = CURRENT_DATE,
      updated_at = now()
    WHERE user_id = _user_id;
  ELSE
    -- Streak broken - reset to 1
    new_streak := 1;
    UPDATE user_xp SET
      streak_days = 1,
      last_activity_date = CURRENT_DATE,
      updated_at = now()
    WHERE user_id = _user_id;
  END IF;

  -- Check for badge unlocks
  PERFORM check_and_unlock_badges(_user_id);

  RETURN json_build_object(
    'success', true,
    'streak_days', new_streak,
    'streak_continued', last_activity = CURRENT_DATE - 1
  );
END;
$$;

-- RLS policy for admins to manage badges
CREATE POLICY "Admins can delete badges" ON public.badges
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert badges" ON public.badges
FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update badges" ON public.badges
FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policy for admins to manage quests
CREATE POLICY "Admins can delete quests" ON public.daily_quests
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert quests" ON public.daily_quests
FOR INSERT WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update quests" ON public.daily_quests
FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));