-- Phase 1: Create Credit System Tables

-- Create user_credits table
CREATE TABLE IF NOT EXISTS public.user_credits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  total_credits INTEGER NOT NULL DEFAULT 0,
  used_credits INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_credits ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_credits
CREATE POLICY "Users can view their own credits"
  ON public.user_credits FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own credits"
  ON public.user_credits FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all credits"
  ON public.user_credits FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update all credits"
  ON public.user_credits FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create credit_transactions table
CREATE TABLE IF NOT EXISTS public.credit_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  amount INTEGER NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('purchase', 'usage', 'bonus', 'refund', 'welcome', 'daily', 'referral')),
  reference_id UUID,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for credit_transactions
CREATE POLICY "Users can view their own transactions"
  ON public.credit_transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own transactions"
  ON public.credit_transactions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all transactions"
  ON public.credit_transactions FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create credit_packages table (replaces quota_packages)
CREATE TABLE IF NOT EXISTS public.credit_packages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  credits INTEGER NOT NULL,
  price_usd NUMERIC NOT NULL,
  price_vnd NUMERIC NOT NULL,
  bonus_percentage INTEGER NOT NULL DEFAULT 0,
  is_popular BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.credit_packages ENABLE ROW LEVEL SECURITY;

-- RLS Policies for credit_packages
CREATE POLICY "Anyone can view active credit packages"
  ON public.credit_packages FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage credit packages"
  ON public.credit_packages FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert default credit packages with slogan pricing
INSERT INTO public.credit_packages (name, credits, price_usd, price_vnd, bonus_percentage, is_popular, display_order)
VALUES 
  ('Mini', 20, 1.2, 30000, 0, false, 1),
  ('Starter', 100, 5, 125000, 0, false, 2),
  ('Popular', 220, 10, 250000, 10, true, 3),
  ('Pro', 500, 20, 500000, 25, false, 4);

-- Stored procedures for credit operations
CREATE OR REPLACE FUNCTION public.get_user_credit_balance(_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  balance INTEGER;
BEGIN
  SELECT (total_credits - used_credits) INTO balance
  FROM public.user_credits
  WHERE user_id = _user_id;
  
  RETURN COALESCE(balance, 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.add_credits(_user_id UUID, _amount INTEGER, _transaction_type TEXT, _description TEXT DEFAULT NULL, _reference_id UUID DEFAULT NULL)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert or update user_credits
  INSERT INTO public.user_credits (user_id, total_credits, used_credits)
  VALUES (_user_id, _amount, 0)
  ON CONFLICT (user_id)
  DO UPDATE SET 
    total_credits = user_credits.total_credits + _amount,
    updated_at = now();
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (user_id, amount, transaction_type, description, reference_id)
  VALUES (_user_id, _amount, _transaction_type, _description, _reference_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.deduct_credit(_user_id UUID, _amount INTEGER, _reference_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_balance INTEGER;
BEGIN
  -- Get current balance
  SELECT (total_credits - used_credits) INTO current_balance
  FROM public.user_credits
  WHERE user_id = _user_id
  FOR UPDATE;
  
  -- Check if user has enough credits
  IF current_balance IS NULL OR current_balance < _amount THEN
    RETURN FALSE;
  END IF;
  
  -- Deduct credits
  UPDATE public.user_credits
  SET used_credits = used_credits + _amount,
      updated_at = now()
  WHERE user_id = _user_id;
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (user_id, amount, transaction_type, reference_id)
  VALUES (_user_id, -_amount, 'usage', _reference_id);
  
  RETURN TRUE;
END;
$$;

-- Trigger to update updated_at
CREATE TRIGGER update_user_credits_updated_at
  BEFORE UPDATE ON public.user_credits
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_credit_packages_updated_at
  BEFORE UPDATE ON public.credit_packages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Migrate existing premium users: Give 200 welcome credits
INSERT INTO public.user_credits (user_id, total_credits, used_credits)
SELECT s.user_id, 200, 0
FROM public.subscriptions s
WHERE s.plan != 'free' AND s.status = 'active'
ON CONFLICT (user_id) DO NOTHING;

-- Record welcome bonus transactions
INSERT INTO public.credit_transactions (user_id, amount, transaction_type, description)
SELECT user_id, 200, 'bonus', 'Welcome bonus for existing Premium users'
FROM public.user_credits
WHERE total_credits = 200;

-- Give all free users 5 welcome credits
INSERT INTO public.user_credits (user_id, total_credits, used_credits)
SELECT p.id, 5, 0
FROM public.profiles p
LEFT JOIN public.user_credits uc ON p.id = uc.user_id
WHERE uc.user_id IS NULL
ON CONFLICT (user_id) DO NOTHING;

-- Record welcome credits for free users
INSERT INTO public.credit_transactions (user_id, amount, transaction_type, description)
SELECT user_id, 5, 'welcome', 'Welcome credits'
FROM public.user_credits
WHERE total_credits = 5;