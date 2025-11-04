-- Create payment_transactions table
CREATE TABLE public.payment_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subscription_plan text NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('crypto', 'pi_coin', 'bank_transfer')),
  amount decimal(10,2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'rejected', 'expired')),
  transaction_proof text,
  wallet_address text,
  bank_info jsonb,
  admin_note text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone
);

-- Enable RLS
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

-- Policies for users
CREATE POLICY "Users can view their own transactions"
ON public.payment_transactions
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own transactions"
ON public.payment_transactions
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending transactions"
ON public.payment_transactions
FOR UPDATE
USING (auth.uid() = user_id AND status = 'pending');

-- Policies for admins
CREATE POLICY "Admins can view all transactions"
ON public.payment_transactions
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update transactions"
ON public.payment_transactions
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger for updated_at
CREATE TRIGGER update_payment_transactions_updated_at
BEFORE UPDATE ON public.payment_transactions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create payment_settings table for admin to configure payment options
CREATE TABLE public.payment_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  payment_method text NOT NULL UNIQUE CHECK (payment_method IN ('crypto', 'pi_coin', 'bank_transfer')),
  is_enabled boolean NOT NULL DEFAULT true,
  wallet_address text,
  bank_details jsonb,
  instructions text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

-- Anyone can read payment settings
CREATE POLICY "Anyone can view payment settings"
ON public.payment_settings
FOR SELECT
USING (true);

-- Only admins can update payment settings
CREATE POLICY "Admins can update payment settings"
ON public.payment_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert default payment settings
INSERT INTO public.payment_settings (payment_method, wallet_address, bank_details, instructions) VALUES
('crypto', 'YOUR_CRYPTO_WALLET_ADDRESS', '{"network": "BSC", "token": "USDT"}', 'Gửi USDT (BEP20) đến địa chỉ ví trên và upload ảnh chứng từ'),
('pi_coin', 'YOUR_PI_WALLET_USERNAME', '{}', 'Gửi Pi coin đến username trên và upload ảnh chứng từ'),
('bank_transfer', NULL, '{"bank_name": "Vietcombank", "account_number": "1234567890", "account_name": "NGUYEN VAN A"}', 'Chuyển khoản đến tài khoản trên với nội dung: PREMIUM [EMAIL CỦA BẠN]');