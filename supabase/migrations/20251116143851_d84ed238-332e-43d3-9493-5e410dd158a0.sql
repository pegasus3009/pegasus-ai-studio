-- Remove Premium-related tables and functions
-- Drop the grant_daily_premium_credits function
DROP FUNCTION IF EXISTS public.grant_daily_premium_credits();

-- Drop subscriptions table
DROP TABLE IF EXISTS public.subscriptions CASCADE;

-- Drop subscription_plans table
DROP TABLE IF EXISTS public.subscription_plans CASCADE;

-- Drop daily_free_credits table
DROP TABLE IF EXISTS public.daily_free_credits CASCADE;

-- Remove is_vip column from trend_templates since we no longer have premium users
ALTER TABLE public.trend_templates DROP COLUMN IF EXISTS is_vip;

-- Clean up any orphaned data in dynamic_content_translations for subscriptions
DELETE FROM public.dynamic_content_translations 
WHERE content_type IN ('subscription_plan', 'subscription_feature');