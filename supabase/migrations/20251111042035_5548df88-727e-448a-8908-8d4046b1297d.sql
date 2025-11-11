-- Add English translations for credits system
INSERT INTO translations (language, translation_key, translation_value, category) VALUES
-- Credits Dashboard
('en', 'credits.dashboard', 'Credits Dashboard', 'ui'),
('en', 'credits.current_balance', 'Current Balance', 'ui'),
('en', 'credits.used', 'used', 'ui'),
('en', 'credits.total', 'total', 'ui'),
('en', 'credits.daily_free', 'Daily Free Credits', 'ui'),
('en', 'credits.claimed_today', 'Claimed Today', 'ui'),
('en', 'credits.claiming', 'Claiming...', 'ui'),
('en', 'credits.claim_5', 'Claim 5 Credits', 'ui'),
('en', 'credits.claimed_success', 'Claimed credits today!', 'ui'),
('en', 'credits.already_claimed', 'Already claimed today', 'ui'),
('en', 'credits.error', 'An error occurred', 'ui'),
('en', 'credits.buy_more', 'Buy More', 'ui'),
('en', 'credits.buy_credits', 'Buy Credits', 'ui'),
('en', 'credits.transaction_history', 'Transaction History', 'ui'),
('en', 'credits.view_details', 'View Details', 'ui'),
('en', 'credits.recent_transactions', 'Recent Transactions', 'ui'),

-- Credits Dropdown
('en', 'credits.from_referrals', 'From Referrals', 'ui'),
('en', 'credits.signup_bonus', 'Signup Bonus', 'ui'),
('en', 'credits.topup_bonus_short', 'Topup Bonus', 'ui'),

-- Transaction History
('en', 'transaction.history_title', 'Transaction History', 'ui'),
('en', 'transaction.view_all_description', 'View all your credit transactions in detail', 'ui'),
('en', 'transaction.date', 'Date', 'ui'),
('en', 'transaction.type', 'Type', 'ui'),
('en', 'transaction.amount', 'Amount', 'ui'),
('en', 'transaction.description', 'Description', 'ui'),
('en', 'transaction.no_transactions', 'No transactions yet', 'ui'),

-- Referral
('en', 'referral.earn_more', 'Invite Friends', 'ui'),

-- Premium/Credits Purchase
('en', 'premium.title', 'Buy Credits', 'ui'),
('en', 'premium.subtitle', '🧋 Save the cost of a bubble tea to create 20 images', 'ui'),
('en', 'premium.current_balance', 'Current Balance', 'ui'),
('en', 'premium.most_popular', 'Most Popular', 'ui'),
('en', 'premium.select_package', 'Select Package', 'ui'),
('en', 'premium.payment_title', 'Payment', 'ui'),
('en', 'premium.select_payment_method', 'Choose a suitable payment method', 'ui'),
('en', 'premium.bank_vn', 'Vietnam Bank', 'ui'),
('en', 'premium.crypto', 'Crypto', 'ui'),
('en', 'premium.picoin', 'Pi Coin', 'ui'),
('en', 'premium.auto_verify', 'Auto verification - Receive credits immediately after transfer', 'ui'),
('en', 'premium.manual_transfer_note', 'Or transfer manually (if automatic payment is not available)', 'ui'),
('en', 'premium.processing', 'Processing...', 'ui'),
('en', 'premium.confirm_transfer', 'Confirm Transfer', 'ui'),
('en', 'premium.error_loading_packages', 'Unable to load credit packages', 'ui'),
('en', 'premium.please_select_package', 'Please select a package', 'ui'),
('en', 'premium.payment_submitted', 'Payment request submitted. System will auto-verify via bank API.', 'ui'),
('en', 'premium.payment_error', 'An error occurred: ', 'ui'),

-- Crypto Payment
('en', 'crypto.title', 'Pay with Cryptocurrency', 'ui'),
('en', 'crypto.instant_payment', 'Instant payment via secure gateway', 'ui'),
('en', 'crypto.instant_payment_title', 'Instant Payment', 'ui'),
('en', 'crypto.instant_confirmation', 'Instant confirmation', 'ui'),
('en', 'crypto.processing', 'Processing...', 'ui'),
('en', 'crypto.pay_now', 'Pay Now with Crypto', 'ui'),
('en', 'crypto.supported_coins', 'Supports: BTC, ETH, USDT, BNB and 150+ coins', 'ui'),
('en', 'crypto.or_manual', 'Or transfer manually', 'ui'),
('en', 'crypto.select_crypto', 'Select Crypto Type', 'ui'),
('en', 'crypto.amount', 'Amount', 'ui'),
('en', 'crypto.wallet_address', 'Wallet Address', 'ui'),
('en', 'crypto.note', 'Note', 'ui'),
('en', 'crypto.manual_note', 'Please transfer the exact network and equivalent amount. After transfer, take a screenshot of the transaction (Transaction Hash) and upload below.', 'ui'),
('en', 'crypto.address_copied', 'Wallet address copied!', 'ui'),
('en', 'crypto.creating_payment', 'Creating payment...', 'ui'),
('en', 'crypto.redirecting', 'Redirecting to payment page...', 'ui'),
('en', 'crypto.payment_error', 'Payment creation error: ', 'ui'),
('en', 'crypto.try_again', 'Please try again', 'ui'),

-- QR Code Payment
('en', 'qrcode.scan_to_transfer', 'Scan QR code to transfer', 'ui'),
('en', 'qrcode.vietnam_only', 'For Vietnam users only', 'ui'),
('en', 'qrcode.scan_momo', 'Scan QR code for Momo payment', 'ui'),
('en', 'qrcode.amount', 'Amount', 'ui'),
('en', 'qrcode.description', 'Description', 'ui'),
('en', 'qrcode.download', 'Download QR Code', 'ui'),
('en', 'qrcode.upload_note', 'After transfer, please take a screenshot and upload below', 'ui'),
('en', 'qrcode.downloaded', 'QR code downloaded!', 'ui'),
('en', 'qrcode.download_error', 'Unable to download QR code', 'ui'),

-- Pi Coin Payment
('en', 'picoin.title', 'Pay with Pi Coin', 'ui'),
('en', 'picoin.price_info', 'Pi coin price updated from market', 'ui'),
('en', 'picoin.price', 'Pi Coin Price', 'ui'),
('en', 'picoin.amount', 'Amount', 'ui'),
('en', 'picoin.need_to_pay', 'Required Payment', 'ui'),
('en', 'picoin.wallet_address', 'Pi Network Wallet Address', 'ui'),
('en', 'picoin.note', 'Note', 'ui'),
('en', 'picoin.manual_note', 'Please transfer the exact amount of Pi coins shown above. After transfer, take a screenshot and upload below for verification.', 'ui'),
('en', 'picoin.address_copied', 'Wallet address copied!', 'ui'),
('en', 'picoin.price_error', 'Unable to fetch Pi coin price from market, using estimated price', 'ui')

ON CONFLICT (language, translation_key) DO UPDATE SET
  translation_value = EXCLUDED.translation_value,
  updated_at = now();