-- Enable realtime for payment_transactions table
ALTER TABLE payment_transactions REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE payment_transactions;

-- Add payment status translations
INSERT INTO translations (language, translation_key, translation_value, category) VALUES
('vi', 'payment_status.no_id', 'Không tìm thấy mã giao dịch', 'ui'),
('vi', 'payment_status.not_found', 'Không tìm thấy giao dịch', 'ui'),
('vi', 'payment_status.fetch_error', 'Lỗi khi tải thông tin giao dịch', 'ui'),
('vi', 'payment_status.completed', '✅ Thanh toán thành công!', 'ui'),
('vi', 'payment_status.failed', '❌ Thanh toán thất bại', 'ui'),
('vi', 'payment_status.status_completed', 'Thanh toán thành công', 'ui'),
('vi', 'payment_status.status_failed', 'Thanh toán thất bại', 'ui'),
('vi', 'payment_status.status_pending', 'Đang chờ thanh toán', 'ui'),
('vi', 'payment_status.desc_completed', 'Credits đã được cộng vào tài khoản của bạn', 'ui'),
('vi', 'payment_status.desc_failed', 'Giao dịch không thành công. Vui lòng thử lại', 'ui'),
('vi', 'payment_status.desc_pending', 'Vui lòng hoàn tất thanh toán trên PayOS. Trang này sẽ tự động cập nhật khi thanh toán hoàn tất.', 'ui'),
('vi', 'payment_status.back', 'Quay lại', 'ui'),
('vi', 'payment_status.package', 'Gói', 'ui'),
('vi', 'payment_status.amount', 'Số tiền', 'ui'),
('vi', 'payment_status.order_code', 'Mã đơn hàng', 'ui'),
('vi', 'payment_status.created_at', 'Ngày tạo', 'ui'),
('vi', 'payment_status.open_payment', 'Mở trang thanh toán', 'ui'),
('vi', 'payment_status.view_credits', 'Xem Credits', 'ui'),
('vi', 'payment_status.try_again', 'Thử lại', 'ui'),
('vi', 'payment_status.auto_update', 'Tự động cập nhật khi có thay đổi...', 'ui'),
('vi', 'admin.payos_transactions', 'PayOS Transactions', 'ui'),
('vi', 'premium.generating_link', 'Đang tạo link thanh toán...', 'ui'),
('vi', 'premium.payos_error', 'Không thể tạo link thanh toán', 'ui'),
('vi', 'premium.opening_payment', '✅ Đang mở trang thanh toán PayOS...', 'ui'),
('vi', 'premium.no_payment_url', 'Không nhận được link thanh toán', 'ui')
ON CONFLICT (language, translation_key) DO UPDATE
SET translation_value = EXCLUDED.translation_value;