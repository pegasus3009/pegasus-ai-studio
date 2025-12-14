
-- Insert milestone badges for images created
INSERT INTO badges (name, name_vi, description, description_vi, icon, category, requirement_type, requirement_value, xp_reward, display_order) VALUES
('First Creation', 'Sáng tạo đầu tiên', 'Create your first image', 'Tạo ảnh đầu tiên của bạn', '🎨', 'milestone', 'images_created', 1, 10, 1),
('Creative Beginner', 'Nhà sáng tạo mới', 'Create 10 images', 'Tạo 10 ảnh', '🖼️', 'milestone', 'images_created', 10, 25, 2),
('Image Enthusiast', 'Người yêu hình ảnh', 'Create 50 images', 'Tạo 50 ảnh', '📸', 'milestone', 'images_created', 50, 50, 3),
('Century Creator', 'Bậc thầy 100', 'Create 100 images', 'Tạo 100 ảnh', '💯', 'milestone', 'images_created', 100, 100, 4),
('Image Master', 'Nghệ nhân hình ảnh', 'Create 500 images', 'Tạo 500 ảnh', '🏆', 'milestone', 'images_created', 500, 250, 5),
('Legendary Creator', 'Huyền thoại sáng tạo', 'Create 1000 images', 'Tạo 1000 ảnh', '👑', 'milestone', 'images_created', 1000, 500, 6),

-- XP milestones
('XP Starter', 'Khởi đầu XP', 'Earn 100 XP', 'Đạt 100 XP', '⭐', 'xp', 'total_xp', 100, 20, 10),
('XP Hunter', 'Thợ săn XP', 'Earn 500 XP', 'Đạt 500 XP', '🌟', 'xp', 'total_xp', 500, 50, 11),
('XP Master', 'Bậc thầy XP', 'Earn 1000 XP', 'Đạt 1000 XP', '💫', 'xp', 'total_xp', 1000, 100, 12),
('XP Legend', 'Huyền thoại XP', 'Earn 5000 XP', 'Đạt 5000 XP', '✨', 'xp', 'total_xp', 5000, 250, 13),
('XP Champion', 'Vô địch XP', 'Earn 10000 XP', 'Đạt 10000 XP', '🔥', 'xp', 'total_xp', 10000, 500, 14),

-- Level milestones
('Level 5', 'Cấp 5', 'Reach level 5', 'Đạt cấp 5', '5️⃣', 'level', 'level_reached', 5, 50, 20),
('Level 10', 'Cấp 10', 'Reach level 10', 'Đạt cấp 10', '🔟', 'level', 'level_reached', 10, 100, 21),
('Level 25', 'Cấp 25', 'Reach level 25', 'Đạt cấp 25', '🎖️', 'level', 'level_reached', 25, 250, 22),
('Level 50', 'Cấp 50', 'Reach level 50', 'Đạt cấp 50', '🏅', 'level', 'level_reached', 50, 500, 23),

-- Streak milestones
('Week Warrior', 'Chiến binh tuần', '7 day login streak', 'Đăng nhập liên tục 7 ngày', '📅', 'streak', 'login_streak', 7, 50, 30),
('Month Master', 'Bậc thầy tháng', '30 day login streak', 'Đăng nhập liên tục 30 ngày', '📆', 'streak', 'login_streak', 30, 200, 31),
('Dedicated User', 'Người dùng tận tâm', '100 day login streak', 'Đăng nhập liên tục 100 ngày', '🗓️', 'streak', 'login_streak', 100, 500, 32)
ON CONFLICT DO NOTHING;

-- Update check_and_unlock_badges function to include total_xp check
CREATE OR REPLACE FUNCTION public.check_and_unlock_badges(_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  badge_record RECORD;
  user_stats RECORD;
  badges_unlocked INTEGER := 0;
BEGIN
  -- Get user stats including total_xp
  SELECT 
    COALESCE((SELECT COUNT(*) FROM processed_images WHERE user_id = _user_id), 0) as images_created,
    COALESCE((SELECT streak_days FROM user_xp WHERE user_id = _user_id), 0) as login_streak,
    COALESCE((SELECT current_level FROM user_xp WHERE user_id = _user_id), 1) as current_level,
    COALESCE((SELECT total_xp FROM user_xp WHERE user_id = _user_id), 0) as total_xp,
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
      (badge_record.requirement_type = 'total_xp' AND user_stats.total_xp >= badge_record.requirement_value) OR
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
