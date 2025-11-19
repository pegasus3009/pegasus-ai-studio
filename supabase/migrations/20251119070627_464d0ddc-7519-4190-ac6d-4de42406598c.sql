-- Create table for navigation settings
CREATE TABLE IF NOT EXISTS public.navigation_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_key TEXT NOT NULL UNIQUE,
  label_vi TEXT NOT NULL,
  label_en TEXT NOT NULL,
  icon TEXT NOT NULL,
  route TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.navigation_settings ENABLE ROW LEVEL SECURITY;

-- Admins can manage navigation settings
CREATE POLICY "Admins can manage navigation settings"
ON public.navigation_settings
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Anyone can view enabled navigation settings
CREATE POLICY "Anyone can view enabled navigation settings"
ON public.navigation_settings
FOR SELECT
TO authenticated
USING (is_enabled = true);

-- Insert default navigation items
INSERT INTO public.navigation_settings (menu_key, label_vi, label_en, icon, route, is_enabled, display_order) VALUES
('studio', 'Studio', 'Studio', 'Wand2', '/studio', true, 1),
('trends', 'Xu Hướng', 'Trends', 'TrendingUp', '/trends', true, 2),
('restoration', 'Phục Hồi Ảnh', 'Restoration', 'Sparkles', '/restoration', true, 3),
('my_styles', 'Phong Cách Của Tôi', 'My Styles', 'Palette', '/my-styles', true, 4),
('history', 'Lịch Sử', 'History', 'History', '/history', true, 5),
('credits', 'Credits', 'Credits', 'Coins', '/credits-dashboard', true, 6),
('referral', 'Giới Thiệu', 'Referral', 'Users', '/referral', true, 7),
('topup', 'Nạp Credits', 'Top Up', 'Zap', '/premium', false, 8);

-- Create trigger to update updated_at
CREATE TRIGGER update_navigation_settings_updated_at
BEFORE UPDATE ON public.navigation_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();