-- Drop existing constraint and add 'payos' to allowed payment methods
ALTER TABLE payment_transactions 
DROP CONSTRAINT IF EXISTS payment_transactions_payment_method_check;

ALTER TABLE payment_transactions 
ADD CONSTRAINT payment_transactions_payment_method_check 
CHECK (payment_method = ANY (ARRAY['bank_transfer'::text, 'crypto'::text, 'qr_code'::text, 'card'::text, 'pi_coin'::text, 'vnpay'::text, 'payos'::text, 'vietqr'::text]));