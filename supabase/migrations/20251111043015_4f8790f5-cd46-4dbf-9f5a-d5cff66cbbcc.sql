-- Add English translations for new payment messages
INSERT INTO translations (language, translation_key, translation_value, category) VALUES
('en', 'premium.payment_verified', 'Payment verified! Credits have been added to your account.', 'ui'),
('en', 'premium.payment_pending', 'Payment pending verification. Please check back later.', 'ui'),
('vi', 'premium.payment_verified', 'Thanh toán đã được xác nhận! Credits đã được cộng vào tài khoản.', 'ui'),
('vi', 'premium.payment_pending', 'Đang chờ xác nhận thanh toán. Vui lòng kiểm tra lại sau.', 'ui')
ON CONFLICT (language, translation_key) DO UPDATE SET
  translation_value = EXCLUDED.translation_value,
  updated_at = now();