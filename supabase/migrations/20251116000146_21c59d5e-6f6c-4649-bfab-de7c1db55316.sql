-- Add is_vip field to trend_templates for premium-only templates
ALTER TABLE public.trend_templates 
ADD COLUMN IF NOT EXISTS is_vip BOOLEAN DEFAULT FALSE;

-- Create subscription plans table
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  price_usd NUMERIC NOT NULL,
  price_vnd NUMERIC NOT NULL,
  daily_credits INTEGER NOT NULL DEFAULT 0,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on subscription_plans
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view active subscription plans
CREATE POLICY "Anyone can view active subscription plans"
ON public.subscription_plans
FOR SELECT
USING (is_active = true);

-- Policy: Admins can manage subscription plans
CREATE POLICY "Admins can manage subscription plans"
ON public.subscription_plans
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert default subscription plans
INSERT INTO public.subscription_plans (name, display_name, price_usd, price_vnd, daily_credits, features, display_order)
VALUES 
  ('free', 'Free', 0, 0, 0, 
   '["5 ảnh/ngày", "Thư viện xu hướng cơ bản", "Hỗ trợ cộng đồng"]'::jsonb, 
   1),
  ('premium_monthly', 'Premium Monthly', 9.99, 249000, 20, 
   '["20 credits mỗi ngày", "Không quảng cáo", "Mẫu VIP trong Thư viện Xu hướng", "Chọn chế độ Transform", "Tùy chỉnh prompt chi tiết", "Hỗ trợ ưu tiên"]'::jsonb, 
   2),
  ('premium_yearly', 'Premium Yearly', 99.99, 2490000, 20, 
   '["20 credits mỗi ngày", "Không quảng cáo", "Mẫu VIP trong Thư viện Xu hướng", "Chọn chế độ Transform", "Tùy chỉnh prompt chi tiết", "Hỗ trợ ưu tiên", "Tiết kiệm 17%"]'::jsonb, 
   3)
ON CONFLICT (name) DO NOTHING;

-- Function to grant daily premium credits
CREATE OR REPLACE FUNCTION public.grant_daily_premium_credits()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  premium_user RECORD;
  daily_credits INTEGER := 20;
BEGIN
  -- Find all premium users who haven't claimed today
  FOR premium_user IN 
    SELECT DISTINCT s.user_id
    FROM subscriptions s
    WHERE s.plan != 'free' 
      AND s.status = 'active'
      AND NOT EXISTS (
        SELECT 1 FROM daily_free_credits dfc
        WHERE dfc.user_id = s.user_id 
          AND dfc.claim_date = CURRENT_DATE
      )
  LOOP
    -- Record the claim
    INSERT INTO daily_free_credits (user_id, claim_date, credits_claimed)
    VALUES (premium_user.user_id, CURRENT_DATE, daily_credits);
    
    -- Add credits
    PERFORM add_credits(
      premium_user.user_id, 
      daily_credits, 
      'premium_daily', 
      'Premium daily credits'
    );
  END LOOP;
END;
$$;

-- Add trigger to automatically update updated_at for subscription_plans
CREATE TRIGGER update_subscription_plans_updated_at
  BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Comment on function
COMMENT ON FUNCTION public.grant_daily_premium_credits() IS 'Grants daily credits to all active premium users. Should be run daily via cron job.';