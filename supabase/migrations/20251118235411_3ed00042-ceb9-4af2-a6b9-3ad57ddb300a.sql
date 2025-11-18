-- Enable realtime for payment_transactions table
ALTER TABLE payment_transactions REPLICA IDENTITY FULL;