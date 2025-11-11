-- Update check constraint to allow credit_purchase transaction type
ALTER TABLE payment_transactions 
DROP CONSTRAINT IF EXISTS check_transaction_type;

ALTER TABLE payment_transactions
ADD CONSTRAINT check_transaction_type 
CHECK (transaction_type IN ('subscription', 'credit_purchase', 'quota_topup'));