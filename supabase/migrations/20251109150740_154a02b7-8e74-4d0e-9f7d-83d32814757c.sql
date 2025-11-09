-- Add referral_code to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE;

-- Generate referral codes for existing users
UPDATE profiles 
SET referral_code = SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8)
WHERE referral_code IS NULL;

-- Create referrals tracking table
CREATE TABLE referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  bonus_granted BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(referred_user_id)
);

-- Enable RLS on referrals
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

-- Users can view their own referrals
CREATE POLICY "Users can view referrals they made"
ON referrals FOR SELECT
USING (auth.uid() = referrer_id);

-- Users can view referrals where they were referred
CREATE POLICY "Users can view their referrer"
ON referrals FOR SELECT
USING (auth.uid() = referred_user_id);

-- Function to generate unique referral code
CREATE OR REPLACE FUNCTION generate_referral_code()
RETURNS TEXT AS $$
DECLARE
  new_code TEXT;
  code_exists BOOLEAN;
BEGIN
  LOOP
    new_code := UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8));
    SELECT EXISTS(SELECT 1 FROM profiles WHERE referral_code = new_code) INTO code_exists;
    EXIT WHEN NOT code_exists;
  END LOOP;
  RETURN new_code;
END;
$$ LANGUAGE plpgsql;

-- Update handle_new_user to generate referral code
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url, referral_code)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    generate_referral_code()
  );
  
  -- Create default subscription (free plan)
  INSERT INTO public.subscriptions (user_id, plan, status)
  VALUES (NEW.id, 'free', 'active');
  
  -- Assign default user role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');
  
  RETURN NEW;
END;
$$;

-- Function to process referral bonus
CREATE OR REPLACE FUNCTION process_referral_bonus(_referred_user_id UUID, _referral_code TEXT)
RETURNS void AS $$
DECLARE
  referrer_user_id UUID;
  bonus_amount INTEGER := 5;
BEGIN
  -- Find referrer by code
  SELECT id INTO referrer_user_id
  FROM profiles
  WHERE referral_code = _referral_code
  AND id != _referred_user_id;
  
  IF referrer_user_id IS NULL THEN
    RETURN;
  END IF;
  
  -- Create referral record
  INSERT INTO referrals (referrer_id, referred_user_id, status, bonus_granted)
  VALUES (referrer_user_id, _referred_user_id, 'completed', true)
  ON CONFLICT (referred_user_id) DO NOTHING;
  
  -- Grant bonus to referrer (5 images)
  PERFORM add_extra_quota(referrer_user_id, bonus_amount);
  
  -- Grant bonus to referred user (5 images)
  PERFORM add_extra_quota(_referred_user_id, bonus_amount);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;