-- Create user XP table
CREATE TABLE public.user_xp (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  total_xp INTEGER NOT NULL DEFAULT 0,
  current_level INTEGER NOT NULL DEFAULT 1,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_activity_date DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create badges definition table
CREATE TABLE public.badges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  name_vi TEXT NOT NULL,
  description TEXT NOT NULL,
  description_vi TEXT NOT NULL,
  icon TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'milestone',
  xp_reward INTEGER NOT NULL DEFAULT 10,
  requirement_type TEXT NOT NULL,
  requirement_value INTEGER NOT NULL DEFAULT 1,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user badges (unlocked badges)
CREATE TABLE public.user_badges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  notified BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(user_id, badge_id)
);

-- Create daily quests definition
CREATE TABLE public.daily_quests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  title_vi TEXT NOT NULL,
  description TEXT NOT NULL,
  description_vi TEXT NOT NULL,
  icon TEXT NOT NULL,
  xp_reward INTEGER NOT NULL DEFAULT 10,
  quest_type TEXT NOT NULL,
  target_count INTEGER NOT NULL DEFAULT 1,
  is_weekly BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create user quest progress
CREATE TABLE public.user_quest_progress (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  quest_id UUID NOT NULL REFERENCES public.daily_quests(id) ON DELETE CASCADE,
  current_progress INTEGER NOT NULL DEFAULT 0,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  is_claimed BOOLEAN NOT NULL DEFAULT false,
  quest_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, quest_id, quest_date)
);

-- Enable RLS
ALTER TABLE public.user_xp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_quest_progress ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_xp
CREATE POLICY "Users can view their own XP" ON public.user_xp FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own XP" ON public.user_xp FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own XP" ON public.user_xp FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all XP" ON public.user_xp FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for badges
CREATE POLICY "Anyone can view active badges" ON public.badges FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage badges" ON public.badges FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for user_badges
CREATE POLICY "Users can view their own badges" ON public.user_badges FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own badges" ON public.user_badges FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own badges" ON public.user_badges FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all user badges" ON public.user_badges FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for daily_quests
CREATE POLICY "Anyone can view active quests" ON public.daily_quests FOR SELECT USING (is_active = true);
CREATE POLICY "Admins can manage quests" ON public.daily_quests FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for user_quest_progress
CREATE POLICY "Users can view their own quest progress" ON public.user_quest_progress FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own quest progress" ON public.user_quest_progress FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own quest progress" ON public.user_quest_progress FOR UPDATE USING (auth.uid() = user_id);

-- Insert default badges
INSERT INTO public.badges (name, name_vi, description, description_vi, icon, category, xp_reward, requirement_type, requirement_value, display_order) VALUES
('Newcomer', 'Người mới', 'Create your first image', 'Tạo ảnh đầu tiên', '🌱', 'milestone', 10, 'images_created', 1, 1),
('Diligent', 'Siêng năng', 'Login 7 days in a row', 'Đăng nhập 7 ngày liên tiếp', '🔥', 'streak', 50, 'login_streak', 7, 2),
('Creator', 'Nhà sáng tạo', 'Create 10 images', 'Tạo 10 ảnh', '🎨', 'content', 60, 'images_created', 10, 3),
('Style Master', 'Bậc thầy Style', 'Use 5 different styles', 'Sử dụng 5 style khác nhau', '✨', 'activity', 80, 'styles_used', 5, 4),
('Trend Follower', 'Theo xu hướng', 'Try 3 trending styles', 'Thử 3 xu hướng', '📈', 'activity', 100, 'trends_used', 3, 5),
('Expert Creator', 'Chuyên gia sáng tạo', 'Create 50 images', 'Tạo 50 ảnh', '🏆', 'content', 100, 'images_created', 50, 6),
('Level 5', 'Level 5', 'Reach level 5', 'Đạt level 5', '⭐', 'level', 100, 'level_reached', 5, 7),
('Restoration Expert', 'Chuyên gia phục hồi', 'Restore 10 images', 'Phục hồi 10 ảnh', '🔧', 'content', 150, 'restorations', 10, 8),
('Dedicated', 'Kiên trì', 'Login 30 days in a row', 'Đăng nhập 30 ngày liên tiếp', '💪', 'streak', 200, 'login_streak', 30, 9),
('Level 10', 'Level 10', 'Reach level 10', 'Đạt level 10', '🌟', 'level', 250, 'level_reached', 10, 10),
('Premium Pioneer', 'Premium Pioneer', 'Become a premium member', 'Trở thành thành viên Premium', '👑', 'special', 500, 'premium_member', 1, 11),
('Master Creator', 'Bậc thầy sáng tạo', 'Create 200 images', 'Tạo 200 ảnh', '🎖️', 'content', 300, 'images_created', 200, 12);

-- Insert default daily quests
INSERT INTO public.daily_quests (title, title_vi, description, description_vi, icon, xp_reward, quest_type, target_count, is_weekly, display_order) VALUES
('Daily Login', 'Đăng nhập hàng ngày', 'Login to the app', 'Đăng nhập vào ứng dụng', '📅', 5, 'login', 1, false, 1),
('Create Image', 'Tạo ảnh', 'Create 1 image today', 'Tạo 1 ảnh hôm nay', '🖼️', 10, 'create_image', 1, false, 2),
('Try New Style', 'Thử style mới', 'Try a style you havent used', 'Thử một style chưa dùng', '🎭', 15, 'new_style', 1, false, 3),
('Create 3 Images', 'Tạo 3 ảnh', 'Create 3 images today', 'Tạo 3 ảnh hôm nay', '📸', 25, 'create_image', 3, false, 4),
('Weekly Creator', 'Người sáng tạo tuần', 'Create 10 images this week', 'Tạo 10 ảnh trong tuần', '🏅', 100, 'create_image', 10, true, 5),
('Weekly Streak', 'Chuỗi đăng nhập tuần', 'Login 5 days this week', 'Đăng nhập 5 ngày trong tuần', '🔥', 75, 'weekly_login', 5, true, 6);

-- Function to add XP and check level up
CREATE OR REPLACE FUNCTION public.add_user_xp(
  _user_id UUID,
  _xp_amount INTEGER,
  _source TEXT DEFAULT 'quest'
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _current_xp INTEGER;
  _new_xp INTEGER;
  _current_level INTEGER;
  _new_level INTEGER;
  _leveled_up BOOLEAN := false;
BEGIN
  -- Get or create user XP record
  INSERT INTO user_xp (user_id, total_xp, current_level)
  VALUES (_user_id, 0, 1)
  ON CONFLICT (user_id) DO NOTHING;

  -- Get current XP
  SELECT total_xp, current_level INTO _current_xp, _current_level
  FROM user_xp WHERE user_id = _user_id;

  _new_xp := _current_xp + _xp_amount;
  _new_level := GREATEST(1, FLOOR(SQRT(_new_xp / 100.0) + 1)::INTEGER);

  IF _new_level > _current_level THEN
    _leveled_up := true;
  END IF;

  -- Update XP
  UPDATE user_xp
  SET total_xp = _new_xp,
      current_level = _new_level,
      updated_at = now()
  WHERE user_id = _user_id;

  RETURN json_build_object(
    'success', true,
    'xp_added', _xp_amount,
    'total_xp', _new_xp,
    'new_level', _new_level,
    'leveled_up', _leveled_up
  );
END;
$$;