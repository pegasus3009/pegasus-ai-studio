-- Add extra_quota column to daily_usage
ALTER TABLE daily_usage ADD COLUMN IF NOT EXISTS extra_quota INTEGER DEFAULT 0;

-- Create quota_packages table
CREATE TABLE quota_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  quota_amount INTEGER NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on quota_packages
ALTER TABLE quota_packages ENABLE ROW LEVEL SECURITY;

-- Anyone can view active quota packages
CREATE POLICY "Anyone can view active quota packages"
ON quota_packages FOR SELECT
USING (is_active = true);

-- Admins can manage quota packages
CREATE POLICY "Admins can manage quota packages"
ON quota_packages FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert starter packages
INSERT INTO quota_packages (name, quota_amount, price, description) VALUES
  ('Gói Nhỏ', 10, 2.00, '10 ảnh xử lý thêm'),
  ('Gói Vừa', 25, 4.00, '25 ảnh xử lý thêm - Tiết kiệm 20%'),
  ('Gói Lớn', 50, 7.00, '50 ảnh xử lý thêm - Tiết kiệm 30%'),
  ('Gói Khủng', 100, 12.00, '100 ảnh xử lý thêm - Tiết kiệm 40%');

-- Update payment_transactions table
ALTER TABLE payment_transactions 
ADD COLUMN IF NOT EXISTS transaction_type TEXT DEFAULT 'subscription',
ADD COLUMN IF NOT EXISTS quota_package_id UUID REFERENCES quota_packages(id);

-- Add constraint for transaction_type
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'check_transaction_type'
  ) THEN
    ALTER TABLE payment_transactions 
    ADD CONSTRAINT check_transaction_type 
    CHECK (transaction_type IN ('subscription', 'quota_topup'));
  END IF;
END $$;

-- Create function to add extra quota
CREATE OR REPLACE FUNCTION add_extra_quota(_user_id UUID, _amount INTEGER)
RETURNS void AS $$
BEGIN
  INSERT INTO daily_usage (user_id, usage_date, images_processed, extra_quota)
  VALUES (_user_id, CURRENT_DATE, 0, _amount)
  ON CONFLICT (user_id, usage_date)
  DO UPDATE SET extra_quota = daily_usage.extra_quota + _amount;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;