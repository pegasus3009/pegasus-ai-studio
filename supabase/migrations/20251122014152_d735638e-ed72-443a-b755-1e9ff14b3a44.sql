-- Add translations for Referral page
INSERT INTO translations (translation_key, language, translation_value, category) VALUES
-- Toast messages
('referral.toast.error_loading', 'vi', 'Không thể tải dữ liệu giới thiệu', 'referral'),
('referral.toast.error_loading', 'en', 'Unable to load referral data', 'referral'),
('referral.toast.link_copied', 'vi', 'Đã copy link giới thiệu!', 'referral'),
('referral.toast.link_copied', 'en', 'Referral link copied!', 'referral'),
('referral.toast.code_copied', 'vi', 'Đã copy mã giới thiệu!', 'referral'),
('referral.toast.code_copied', 'en', 'Referral code copied!', 'referral'),

-- Share text
('referral.share.text', 'vi', 'Tham gia Pegasus AI và nhận ngay 20 credits miễn phí! Sử dụng mã giới thiệu của tôi: {code}', 'referral'),
('referral.share.text', 'en', 'Join Pegasus AI and get 20 free credits! Use my referral code: {code}', 'referral'),
('referral.share.title', 'vi', 'Giới thiệu Pegasus AI', 'referral'),
('referral.share.title', 'en', 'Refer Pegasus AI', 'referral'),
('referral.share.twitter_text', 'vi', '🎨 Tham gia Pegasus AI - Công cụ chỉnh sửa ảnh AI mạnh mẽ!\n\n✨ Nhận ngay 20 credits miễn phí khi đăng ký\n🎁 Sử dụng mã: {code}\n\n', 'referral'),
('referral.share.twitter_text', 'en', '🎨 Join Pegasus AI - Powerful AI image editing tool!\n\n✨ Get 20 free credits on signup\n🎁 Use code: {code}\n\n', 'referral'),
('referral.share.telegram_text', 'vi', '🎨 Tham gia Pegasus AI và nhận ngay 20 credits miễn phí!\n\nSử dụng mã giới thiệu: {code}', 'referral'),
('referral.share.telegram_text', 'en', '🎨 Join Pegasus AI and get 20 free credits!\n\nUse referral code: {code}', 'referral'),
('referral.share.whatsapp_text', 'vi', '🎨 *Pegasus AI - Chỉnh sửa ảnh bằng AI*\n\n✨ Nhận ngay *20 credits miễn phí* khi đăng ký!\n\n🎁 Mã giới thiệu: *{code}*\n\n', 'referral'),
('referral.share.whatsapp_text', 'en', '🎨 *Pegasus AI - AI Image Editing*\n\n✨ Get *20 free credits* on signup!\n\n🎁 Referral code: *{code}*\n\n', 'referral'),
('referral.share.quick_title', 'vi', '🚀 Chia sẻ nhanh lên mạng xã hội', 'referral'),
('referral.share.quick_title', 'en', '🚀 Quick share to social media', 'referral'),
('referral.share.tip', 'vi', '💡 Mỗi nền tảng có message tối ưu riêng để thu hút bạn bè!', 'referral'),
('referral.share.tip', 'en', '💡 Each platform has optimized messages to attract friends!', 'referral'),

-- Loading
('referral.loading', 'vi', 'Đang tải...', 'referral'),
('referral.loading', 'en', 'Loading...', 'referral'),

-- Page title and subtitle
('referral.title', 'vi', 'Giới thiệu bạn bè', 'referral'),
('referral.title', 'en', 'Refer Friends', 'referral'),
('referral.subtitle', 'vi', 'Mời bạn bè và nhận 20 credits + 20% mỗi khi họ nạp tiền!', 'referral'),
('referral.subtitle', 'en', 'Invite friends and get 20 credits + 20% every time they purchase!', 'referral'),

-- Stats
('referral.stats.invited', 'vi', 'Bạn bè đã mời', 'referral'),
('referral.stats.invited', 'en', 'Friends Invited', 'referral'),
('referral.stats.total_invites', 'vi', 'Tổng số lời mời', 'referral'),
('referral.stats.total_invites', 'en', 'Total invites', 'referral'),
('referral.stats.successful', 'vi', 'Thành công', 'referral'),
('referral.stats.successful', 'en', 'Successful', 'referral'),
('referral.stats.confirmed', 'vi', 'Đã đăng ký và xác nhận', 'referral'),
('referral.stats.confirmed', 'en', 'Signed up and confirmed', 'referral'),
('referral.stats.total_bonus', 'vi', 'Tổng thưởng', 'referral'),
('referral.stats.total_bonus', 'en', 'Total Bonus', 'referral'),
('referral.stats.credits_received', 'vi', 'Credits đã nhận thưởng', 'referral'),
('referral.stats.credits_received', 'en', 'Credits received', 'referral'),

-- Code section
('referral.code.title', 'vi', 'Mã giới thiệu của bạn', 'referral'),
('referral.code.title', 'en', 'Your Referral Code', 'referral'),
('referral.code.label', 'vi', 'Mã giới thiệu', 'referral'),
('referral.code.label', 'en', 'Referral Code', 'referral'),
('referral.code.link_label', 'vi', 'Link giới thiệu', 'referral'),
('referral.code.link_label', 'en', 'Referral Link', 'referral'),
('referral.code.preview_hint', 'vi', '👆 Link preview khi share lên mạng xã hội', 'referral'),
('referral.code.preview_hint', 'en', '👆 Link preview when sharing on social media', 'referral'),

-- Preview
('referral.preview.title', 'vi', 'Pegasus AI - Biến đổi ảnh bằng phép màu AI 🎨', 'referral'),
('referral.preview.title', 'en', 'Pegasus AI - Transform images with AI magic 🎨', 'referral'),
('referral.preview.description', 'vi', '✨ Chỉnh sửa ảnh chuyên nghiệp bằng AI • Phục hồi ảnh cũ • Áp dụng hiệu ứng xu hướng • Nhận ngay 20 credits MIỄN PHÍ khi đăng ký!', 'referral'),
('referral.preview.description', 'en', '✨ Professional AI photo editing • Restore old photos • Apply trending effects • Get 20 FREE credits on signup!', 'referral'),

-- How it works
('referral.how_it_works.title', 'vi', 'Cách hoạt động', 'referral'),
('referral.how_it_works.title', 'en', 'How it works', 'referral'),
('referral.how_it_works.step1', 'vi', 'Chia sẻ mã hoặc link giới thiệu với bạn bè qua mạng xã hội', 'referral'),
('referral.how_it_works.step1', 'en', 'Share your referral code or link with friends on social media', 'referral'),
('referral.how_it_works.step2', 'vi', 'Bạn bè đăng ký bằng mã của bạn và nhận ngay 10 credits miễn phí', 'referral'),
('referral.how_it_works.step2', 'en', 'Friends sign up with your code and get 10 free credits', 'referral'),
('referral.how_it_works.step3', 'vi', 'Bạn cũng nhận 20 credits thưởng cho mỗi người đăng ký thành công', 'referral'),
('referral.how_it_works.step3', 'en', 'You also get 20 bonus credits for each successful signup', 'referral'),
('referral.how_it_works.step4', 'vi', 'Khi bạn bè nạp tiền, bạn nhận thêm 20% số credits họ mua', 'referral'),
('referral.how_it_works.step4', 'en', 'When friends purchase, you get 20% of the credits they buy', 'referral'),
('referral.how_it_works.tip', 'vi', 'Mẹo: Share lên nhiều nền tảng để tăng cơ hội nhận thưởng!', 'referral'),
('referral.how_it_works.tip', 'en', 'Tip: Share on multiple platforms to increase your chances!', 'referral'),

-- Referral list
('referral.list.title', 'vi', 'Danh sách bạn bè đã mời', 'referral'),
('referral.list.title', 'en', 'Friends You Invited', 'referral'),
('referral.list.new_user', 'vi', 'Người dùng mới', 'referral'),
('referral.list.new_user', 'en', 'New User', 'referral'),
('referral.list.signup_bonus', 'vi', '+{credits} credits đăng ký', 'referral'),
('referral.list.signup_bonus', 'en', '+{credits} signup credits', 'referral'),
('referral.list.purchase_bonus', 'vi', '+{credits} credits từ nạp tiền', 'referral'),
('referral.list.purchase_bonus', 'en', '+{credits} purchase credits', 'referral'),
('referral.list.pending', 'vi', 'Đang chờ', 'referral'),
('referral.list.pending', 'en', 'Pending', 'referral'),

-- Empty state
('referral.empty.title', 'vi', 'Chưa có lời mời nào', 'referral'),
('referral.empty.title', 'en', 'No Invitations Yet', 'referral'),
('referral.empty.description', 'vi', 'Bắt đầu mời bạn bè và nhận thưởng ngay hôm nay!', 'referral'),
('referral.empty.description', 'en', 'Start inviting friends and get rewards today!', 'referral'),
('referral.empty.share_button', 'vi', 'Chia sẻ ngay', 'referral'),
('referral.empty.share_button', 'en', 'Share Now', 'referral')

ON CONFLICT (translation_key, language) 
DO UPDATE SET 
  translation_value = EXCLUDED.translation_value,
  updated_at = now();