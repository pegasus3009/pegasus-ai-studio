-- Grant admin role to kienphuc82@gmail.com
-- First, find the user ID (this will be inserted manually or via trigger)
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role
FROM auth.users
WHERE email = 'kienphuc82@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

-- Create credit_codes table for managing credit redemption codes
CREATE TABLE public.credit_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code text NOT NULL UNIQUE,
  credit_amount integer NOT NULL,
  max_uses integer NOT NULL DEFAULT 1,
  current_uses integer NOT NULL DEFAULT 0,
  expires_at timestamp with time zone,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create credit_code_redemptions table to track who redeemed what
CREATE TABLE public.credit_code_redemptions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code_id uuid NOT NULL REFERENCES public.credit_codes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  credit_amount integer NOT NULL,
  redeemed_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(code_id, user_id)
);

-- Enable RLS
ALTER TABLE public.credit_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_code_redemptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for credit_codes
CREATE POLICY "Admins can manage credit codes"
ON public.credit_codes
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view active credit codes when redeeming"
ON public.credit_codes
FOR SELECT
USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));

-- RLS Policies for credit_code_redemptions
CREATE POLICY "Admins can view all redemptions"
ON public.credit_code_redemptions
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view their own redemptions"
ON public.credit_code_redemptions
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own redemptions"
ON public.credit_code_redemptions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Create function to redeem credit code
CREATE OR REPLACE FUNCTION public.redeem_credit_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code_record credit_codes%ROWTYPE;
  v_user_id uuid;
  v_credit_amount integer;
  v_already_redeemed boolean;
BEGIN
  -- Get current user
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Bạn cần đăng nhập để sử dụng mã credit');
  END IF;

  -- Get code details
  SELECT * INTO v_code_record
  FROM credit_codes
  WHERE code = p_code
  AND is_active = true
  AND (expires_at IS NULL OR expires_at > now())
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Mã không hợp lệ hoặc đã hết hạn');
  END IF;

  -- Check if code has reached max uses
  IF v_code_record.current_uses >= v_code_record.max_uses THEN
    RETURN jsonb_build_object('success', false, 'message', 'Mã đã hết lượt sử dụng');
  END IF;

  -- Check if user already redeemed this code
  SELECT EXISTS(
    SELECT 1 FROM credit_code_redemptions
    WHERE code_id = v_code_record.id AND user_id = v_user_id
  ) INTO v_already_redeemed;

  IF v_already_redeemed THEN
    RETURN jsonb_build_object('success', false, 'message', 'Bạn đã sử dụng mã này rồi');
  END IF;

  v_credit_amount := v_code_record.credit_amount;

  -- Insert redemption record
  INSERT INTO credit_code_redemptions (code_id, user_id, credit_amount)
  VALUES (v_code_record.id, v_user_id, v_credit_amount);

  -- Update code usage count
  UPDATE credit_codes
  SET current_uses = current_uses + 1,
      updated_at = now()
  WHERE id = v_code_record.id;

  -- Add extra quota to user's daily_usage
  INSERT INTO daily_usage (user_id, usage_date, extra_quota, images_processed)
  VALUES (v_user_id, CURRENT_DATE, v_credit_amount, 0)
  ON CONFLICT (user_id, usage_date)
  DO UPDATE SET extra_quota = daily_usage.extra_quota + v_credit_amount;

  RETURN jsonb_build_object(
    'success', true, 
    'message', format('Đã thêm %s credit vào tài khoản của bạn!', v_credit_amount),
    'credit_amount', v_credit_amount
  );
END;
$$;

-- Create trigger to update updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_credit_codes_updated_at
BEFORE UPDATE ON public.credit_codes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();