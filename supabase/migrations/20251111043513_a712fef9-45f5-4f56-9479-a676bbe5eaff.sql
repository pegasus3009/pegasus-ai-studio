-- Add payment history page translations
INSERT INTO translations (language, translation_key, translation_value, category) VALUES
-- Vietnamese
('vi', 'payment.load_error', 'Không thể tải lịch sử thanh toán', 'ui'),
('vi', 'payment.status_completed', 'Hoàn thành', 'ui'),
('vi', 'payment.status_pending', 'Đang chờ', 'ui'),
('vi', 'payment.status_failed', 'Thất bại', 'ui'),
('vi', 'payment.status_cancelled', 'Đã hủy', 'ui'),
('vi', 'payment.method_bank', 'Chuyển khoản', 'ui'),
('vi', 'payment.method_crypto', 'Crypto', 'ui'),
('vi', 'payment.method_picoin', 'Pi Coin', 'ui'),
('vi', 'payment.type_credit', 'Mua credits', 'ui'),
('vi', 'payment.type_subscription', 'Đăng ký gói', 'ui'),
('vi', 'payment.type_quota', 'Nạp quota', 'ui'),
('vi', 'payment.history_title', 'Lịch sử thanh toán', 'ui'),
('vi', 'payment.history_subtitle', 'Xem chi tiết tất cả các giao dịch thanh toán của bạn', 'ui'),
('vi', 'payment.recent_payments', 'Thanh toán gần đây', 'ui'),
('vi', 'payment.no_transactions', 'Chưa có giao dịch thanh toán nào', 'ui'),
('vi', 'premium.verifying_payment', 'Đang xác minh thanh toán...', 'ui'),
('vi', 'premium.verification_error', 'Không thể xác minh thanh toán. Vui lòng kiểm tra lịch sử giao dịch.', 'ui'),
('vi', 'premium.auto_verify_note', '💡 Sau khi xác nhận, hệ thống sẽ tự động kiểm tra thanh toán trong vài giây', 'ui'),

-- English
('en', 'payment.load_error', 'Unable to load payment history', 'ui'),
('en', 'payment.status_completed', 'Completed', 'ui'),
('en', 'payment.status_pending', 'Pending', 'ui'),
('en', 'payment.status_failed', 'Failed', 'ui'),
('en', 'payment.status_cancelled', 'Cancelled', 'ui'),
('en', 'payment.method_bank', 'Bank Transfer', 'ui'),
('en', 'payment.method_crypto', 'Crypto', 'ui'),
('en', 'payment.method_picoin', 'Pi Coin', 'ui'),
('en', 'payment.type_credit', 'Credit Purchase', 'ui'),
('en', 'payment.type_subscription', 'Subscription', 'ui'),
('en', 'payment.type_quota', 'Quota Top-up', 'ui'),
('en', 'payment.history_title', 'Payment History', 'ui'),
('en', 'payment.history_subtitle', 'View all your payment transaction details', 'ui'),
('en', 'payment.recent_payments', 'Recent Payments', 'ui'),
('en', 'payment.no_transactions', 'No payment transactions yet', 'ui'),
('en', 'premium.verifying_payment', 'Verifying payment...', 'ui'),
('en', 'premium.verification_error', 'Unable to verify payment. Please check transaction history.', 'ui'),
('en', 'premium.auto_verify_note', '💡 After confirmation, the system will automatically verify payment in a few seconds', 'ui')
ON CONFLICT (language, translation_key) DO UPDATE
SET translation_value = EXCLUDED.translation_value,
    updated_at = now();