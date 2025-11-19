-- Create banners table for homepage announcements
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info', -- info, warning, success, error
  start_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  end_date TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  priority INTEGER NOT NULL DEFAULT 0,
  target_countries TEXT[], -- null means all countries, ['VN'] means Vietnam only, ['US', 'UK'] means US and UK only
  link_url TEXT,
  link_text TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_banners_active_dates ON public.banners(is_active, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_banners_priority ON public.banners(priority DESC);

-- Enable RLS
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;

-- Admins can manage all banners
CREATE POLICY "Admins can manage banners"
  ON public.banners
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Anyone can view active banners within date range
CREATE POLICY "Anyone can view active banners"
  ON public.banners
  FOR SELECT
  USING (
    is_active = true 
    AND start_date <= NOW() 
    AND (end_date IS NULL OR end_date >= NOW())
  );

-- Add trigger for updated_at
CREATE TRIGGER update_banners_updated_at
  BEFORE UPDATE ON public.banners
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add target_countries to navigation_settings
ALTER TABLE public.navigation_settings
ADD COLUMN IF NOT EXISTS target_countries TEXT[];

-- Create index for navigation settings
CREATE INDEX IF NOT EXISTS idx_navigation_target_countries ON public.navigation_settings USING GIN(target_countries);

-- Enable realtime for banners
ALTER PUBLICATION supabase_realtime ADD TABLE public.banners;