-- Add translations for auto payment verification
INSERT INTO public.translations (translation_key, language, translation_value, category) VALUES
('premium.auto_verify', 'vi', 'Tự động xác minh thanh toán', 'premium'),
('premium.auto_verify', 'en', 'Auto payment verification', 'premium'),
('premium.auto_verify_note', 'vi', 'Hệ thống sẽ tự động kiểm tra giao dịch trong lịch sử ngân hàng. Nếu khớp số tiền và nội dung, credits sẽ được cộng ngay lập tức.', 'premium'),
('premium.auto_verify_note', 'en', 'System will automatically check transaction in bank history. If amount and content match, credits will be added immediately.', 'premium'),
('premium.transfer_content', 'vi', 'Nội dung chuyển khoản:', 'premium'),
('premium.transfer_content', 'en', 'Transfer content:', 'premium'),
('premium.content_note', 'vi', 'Vui lòng nhập chính xác nội dung này khi chuyển khoản để hệ thống tự động xác minh.', 'premium'),
('premium.content_note', 'en', 'Please enter this content exactly when transferring to enable auto verification.', 'premium'),
('premium.checking_payment', 'vi', 'Đang kiểm tra giao dịch trong lịch sử ngân hàng...', 'premium'),
('premium.checking_payment', 'en', 'Checking transaction in bank history...', 'premium'),
('premium.payment_not_found', 'vi', '⏳ Chưa tìm thấy giao dịch khớp. Vui lòng thử lại sau 1-2 phút hoặc kiểm tra lại nội dung chuyển khoản.', 'premium'),
('premium.payment_not_found', 'en', '⏳ No matching transaction found. Please try again in 1-2 minutes or check transfer content.', 'premium'),
('premium.check_error', 'vi', 'Lỗi khi kiểm tra giao dịch. Vui lòng thử lại sau.', 'premium'),
('premium.check_error', 'en', 'Error checking transaction. Please try again later.', 'premium'),
('premium.auto_check_note', 'vi', '💡 Sau khi bấm xác nhận, hệ thống sẽ tự động kiểm tra ngay. Nếu chưa tìm thấy, vui lòng đợi 1-2 phút và thử lại.', 'premium'),
('premium.auto_check_note', 'en', '💡 After confirming, system will automatically check immediately. If not found, please wait 1-2 minutes and try again.', 'premium')
ON CONFLICT (translation_key, language) DO UPDATE SET
  translation_value = EXCLUDED.translation_value,
  updated_at = now();