-- Add translations for manual payment verification
INSERT INTO public.translations (translation_key, language, translation_value, category) VALUES
('premium.manual_verify', 'vi', 'Admin sẽ xác minh thanh toán thủ công', 'premium'),
('premium.manual_verify', 'en', 'Admin will verify payment manually', 'premium'),
('premium.verify_time', 'vi', 'Thời gian xác minh: 5-30 phút. Credits sẽ được cộng sau khi xác minh.', 'premium'),
('premium.verify_time', 'en', 'Verification time: 5-30 minutes. Credits will be added after verification.', 'premium'),
('premium.pending_note', 'vi', '💡 Giao dịch sẽ được admin xác minh trong 5-30 phút. Bạn có thể kiểm tra trạng thái tại trang Lịch sử thanh toán.', 'premium'),
('premium.pending_note', 'en', '💡 Transaction will be verified by admin in 5-30 minutes. You can check status in Payment History page.', 'premium')
ON CONFLICT (translation_key, language) DO UPDATE SET
  translation_value = EXCLUDED.translation_value,
  updated_at = now();