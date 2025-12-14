
-- Add referral milestone badges
INSERT INTO public.badges (name, name_vi, description, description_vi, icon, category, requirement_type, requirement_value, xp_reward, display_order) VALUES
('First Referral', 'Lần giới thiệu đầu tiên', 'Successfully referred 1 friend', 'Giới thiệu thành công 1 người bạn', '👋', 'referral', 'referrals', 1, 20, 50),
('Social Butterfly', 'Bươm bướm xã hội', 'Successfully referred 5 friends', 'Giới thiệu thành công 5 người bạn', '🦋', 'referral', 'referrals', 5, 100, 51),
('Community Builder', 'Người xây dựng cộng đồng', 'Successfully referred 10 friends', 'Giới thiệu thành công 10 người bạn', '🏘️', 'referral', 'referrals', 10, 250, 52),
('Ambassador', 'Đại sứ', 'Successfully referred 25 friends', 'Giới thiệu thành công 25 người bạn', '🎖️', 'referral', 'referrals', 25, 500, 53),
('Legend Recruiter', 'Tuyển dụng huyền thoại', 'Successfully referred 50 friends', 'Giới thiệu thành công 50 người bạn', '👑', 'referral', 'referrals', 50, 1000, 54);

-- Update check_and_unlock_badges to include referrals count
CREATE OR REPLACE FUNCTION public.check_and_unlock_badges(_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  badge_record RECORD;
  user_stats RECORD;
  badges_unlocked INTEGER := 0;
BEGIN
  -- Get user stats including referrals count
  SELECT 
    COALESCE((SELECT COUNT(*) FROM processed_images WHERE user_id = _user_id), 0) as images_created,
    COALESCE((SELECT streak_days FROM user_xp WHERE user_id = _user_id), 0) as login_streak,
    COALESCE((SELECT current_level FROM user_xp WHERE user_id = _user_id), 1) as current_level,
    COALESCE((SELECT total_xp FROM user_xp WHERE user_id = _user_id), 0) as total_xp,
    COALESCE((SELECT COUNT(DISTINCT trend_id) FROM processed_images WHERE user_id = _user_id AND trend_id IS NOT NULL), 0) as trends_used,
    COALESCE((SELECT COUNT(DISTINCT metadata->>'style') FROM processed_images WHERE user_id = _user_id AND metadata->>'style' IS NOT NULL), 0) as styles_used,
    COALESCE((SELECT COUNT(*) FROM processed_images WHERE user_id = _user_id AND operation_type = 'restore'), 0) as restorations,
    COALESCE((SELECT COUNT(*) FROM payment_transactions WHERE user_id = _user_id AND status = 'completed'), 0) as premium_purchases,
    COALESCE((SELECT COUNT(*) FROM referrals WHERE referrer_id = _user_id AND status = 'completed'), 0) as referrals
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
      (badge_record.requirement_type = 'total_xp' AND user_stats.total_xp >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'trends_used' AND user_stats.trends_used >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'styles_used' AND user_stats.styles_used >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'restorations' AND user_stats.restorations >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'premium_member' AND user_stats.premium_purchases >= badge_record.requirement_value) OR
      (badge_record.requirement_type = 'referrals' AND user_stats.referrals >= badge_record.requirement_value)
    ) THEN
      -- Unlock badge
      INSERT INTO user_badges (user_id, badge_id, notified)
      VALUES (_user_id, badge_record.id, false)
      ON CONFLICT (user_id, badge_id) DO NOTHING;
      
      -- Add XP for badge
      PERFORM add_user_xp(_user_id, badge_record.xp_reward, 'badge');
      
      -- Send notification for badge unlock
      PERFORM send_notification(
        _user_id,
        '🏆 Huy hiệu mới!',
        format('Chúc mừng! Bạn đã mở khóa huy hiệu "%s" và nhận được %s XP!', badge_record.name_vi, badge_record.xp_reward),
        'achievement',
        'badge',
        badge_record.id
      );
      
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

-- Update add_user_xp to send notification on level up
CREATE OR REPLACE FUNCTION public.add_user_xp(_user_id uuid, _xp_amount integer, _source text DEFAULT NULL)
RETURNS json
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
  
  -- Send notification on level up
  IF _level_up THEN
    PERFORM send_notification(
      _user_id,
      '🎉 Lên cấp!',
      format('Chúc mừng! Bạn đã đạt Level %s! Tiếp tục phát huy nhé!', _new_level),
      'achievement',
      'level_up',
      NULL
    );
  END IF;
  
  RETURN json_build_object(
    'new_xp', _new_xp,
    'new_level', _new_level,
    'level_up', _level_up,
    'xp_added', _xp_amount
  );
END;
$$;
