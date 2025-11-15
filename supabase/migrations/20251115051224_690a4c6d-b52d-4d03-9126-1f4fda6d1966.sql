-- Add 'vnpay' to the payment_method check constraint
ALTER TABLE payment_transactions
DROP CONSTRAINT IF EXISTS payment_transactions_payment_method_check;

ALTER TABLE payment_transactions
ADD CONSTRAINT payment_transactions_payment_method_check
CHECK (payment_method IN ('bank_transfer', 'crypto', 'qr_code', 'card', 'pi_coin', 'vnpay'));