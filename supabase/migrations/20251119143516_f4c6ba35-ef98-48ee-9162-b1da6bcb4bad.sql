-- Drop the existing check constraint
ALTER TABLE payment_settings DROP CONSTRAINT IF EXISTS payment_settings_payment_method_check;

-- Remove pi_coin first (before adding new constraint)
DELETE FROM payment_settings WHERE payment_method = 'pi_coin';

-- Add new check constraint with only valid payment methods
ALTER TABLE payment_settings ADD CONSTRAINT payment_settings_payment_method_check 
CHECK (payment_method IN ('bank_transfer', 'crypto', 'vnpay', 'vietqr', 'payos'));

-- Insert missing payment methods
INSERT INTO payment_settings (payment_method, is_enabled, bank_details, wallet_address, instructions)
VALUES 
  ('vnpay', true, '{}', NULL, 'Thanh toán qua cổng VNPay - Hỗ trợ thẻ ATM nội địa, Visa, Mastercard'),
  ('vietqr', true, '{}', NULL, 'Quét mã QR để thanh toán nhanh qua ứng dụng ngân hàng'),
  ('payos', false, '{}', NULL, 'Cổng thanh toán PayOS')
ON CONFLICT (payment_method) DO NOTHING;