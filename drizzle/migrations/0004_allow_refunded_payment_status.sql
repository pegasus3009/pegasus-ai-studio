ALTER TABLE public.payment_transactions DROP CONSTRAINT IF EXISTS payment_transactions_status_check;
ALTER TABLE public.payment_transactions ADD CONSTRAINT payment_transactions_status_check
  CHECK (status = ANY (ARRAY['pending'::text, 'completed'::text, 'rejected'::text, 'expired'::text, 'refunded'::text]));