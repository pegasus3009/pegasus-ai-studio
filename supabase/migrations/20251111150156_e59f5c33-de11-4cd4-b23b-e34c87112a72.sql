-- Create table to store VietQR transaction verification logs
CREATE TABLE IF NOT EXISTS public.vietqr_transaction_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES public.payment_transactions(id) ON DELETE CASCADE,
  check_type TEXT NOT NULL, -- 'manual', 'auto', 'webhook'
  status TEXT NOT NULL, -- 'success', 'failed', 'no_match'
  vietqr_response JSONB,
  matched_bank_transaction JSONB,
  error_message TEXT,
  checked_by TEXT, -- 'system', 'admin', 'webhook'
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Create index for faster queries
CREATE INDEX idx_vietqr_logs_transaction_id ON public.vietqr_transaction_logs(transaction_id);
CREATE INDEX idx_vietqr_logs_created_at ON public.vietqr_transaction_logs(created_at DESC);
CREATE INDEX idx_vietqr_logs_status ON public.vietqr_transaction_logs(status);

-- Enable RLS
ALTER TABLE public.vietqr_transaction_logs ENABLE ROW LEVEL SECURITY;

-- Admin can view all logs
CREATE POLICY "Admins can view all vietqr logs"
  ON public.vietqr_transaction_logs
  FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- System can insert logs
CREATE POLICY "System can insert vietqr logs"
  ON public.vietqr_transaction_logs
  FOR INSERT
  WITH CHECK (true);