-- ==================================================
-- COMPREHENSIVE CREDIT SECURITY FIXES
-- ==================================================

-- 1. CREATE AUDIT LOG TABLE
CREATE TABLE IF NOT EXISTS credit_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  action TEXT NOT NULL, -- 'add', 'deduct', 'refund', 'admin_adjustment'
  amount INTEGER NOT NULL,
  balance_before INTEGER,
  balance_after INTEGER,
  source TEXT NOT NULL, -- 'webhook', 'admin', 'system', 'refund'
  transaction_type TEXT,
  reference_id UUID,
  admin_user_id UUID REFERENCES auth.users,
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_credit_audit_log_user_id ON credit_audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_credit_audit_log_reference_id ON credit_audit_log(reference_id);
CREATE INDEX IF NOT EXISTS idx_credit_audit_log_created_at ON credit_audit_log(created_at DESC);

-- RLS for audit log
ALTER TABLE credit_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view all audit logs" ON credit_audit_log;
CREATE POLICY "Admins can view all audit logs"
  ON credit_audit_log FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Users can view their own audit logs" ON credit_audit_log;
CREATE POLICY "Users can view their own audit logs"
  ON credit_audit_log FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "System can insert audit logs" ON credit_audit_log;
CREATE POLICY "System can insert audit logs"
  ON credit_audit_log FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- 2. ADD IDEMPOTENCY FIELD TO PAYMENT_TRANSACTIONS
ALTER TABLE payment_transactions 
ADD COLUMN IF NOT EXISTS processed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS processing_lock_id UUID,
ADD COLUMN IF NOT EXISTS credits_added INTEGER;

-- Index for idempotency checks
CREATE INDEX IF NOT EXISTS idx_payment_transactions_processed_at ON payment_transactions(processed_at) WHERE processed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status_created ON payment_transactions(status, created_at);

-- 3. UPDATE add_credits FUNCTION WITH LOCKING & AUDIT
CREATE OR REPLACE FUNCTION public.add_credits(
  _user_id UUID,
  _amount INTEGER,
  _transaction_type TEXT,
  _description TEXT DEFAULT NULL,
  _reference_id UUID DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  balance_before INTEGER;
  balance_after INTEGER;
  admin_id UUID;
BEGIN
  -- SECURITY: Only service_role or admins can call this
  IF current_setting('request.jwt.claims', true)::json->>'role' != 'service_role' AND 
     NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Only system or admin can add credits';
  END IF;

  -- Get admin user if called by admin
  IF has_role(auth.uid(), 'admin'::app_role) THEN
    admin_id := auth.uid();
  END IF;

  -- LOCKING: Lock user_credits row to prevent race conditions
  SELECT (total_credits - used_credits) INTO balance_before
  FROM public.user_credits
  WHERE user_id = _user_id
  FOR UPDATE; -- ROW LOCK

  -- Insert or update user_credits
  INSERT INTO public.user_credits (user_id, total_credits, used_credits)
  VALUES (_user_id, _amount, 0)
  ON CONFLICT (user_id)
  DO UPDATE SET 
    total_credits = user_credits.total_credits + _amount,
    updated_at = now();
  
  -- Get balance after
  SELECT (total_credits - used_credits) INTO balance_after
  FROM public.user_credits
  WHERE user_id = _user_id;
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (user_id, amount, transaction_type, description, reference_id)
  VALUES (_user_id, _amount, _transaction_type, _description, _reference_id);

  -- AUDIT LOG
  INSERT INTO credit_audit_log (
    user_id, action, amount, balance_before, balance_after, 
    source, transaction_type, reference_id, admin_user_id
  ) VALUES (
    _user_id, 'add', _amount, COALESCE(balance_before, 0), balance_after,
    CASE WHEN admin_id IS NOT NULL THEN 'admin' ELSE 'system' END,
    _transaction_type, _reference_id, admin_id
  );
END;
$$;

-- 4. UPDATE deduct_credit FUNCTION WITH LOCKING & AUDIT
CREATE OR REPLACE FUNCTION public.deduct_credit(
  _user_id UUID,
  _amount INTEGER,
  _reference_id UUID DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  current_balance INTEGER;
  balance_before INTEGER;
  balance_after INTEGER;
  admin_id UUID;
BEGIN
  -- SECURITY: Only service_role or admins can call this
  IF current_setting('request.jwt.claims', true)::json->>'role' != 'service_role' AND 
     NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Only system or admin can deduct credits';
  END IF;

  -- Get admin user if called by admin
  IF has_role(auth.uid(), 'admin'::app_role) THEN
    admin_id := auth.uid();
  END IF;

  -- LOCKING: Lock row to prevent race conditions
  SELECT (total_credits - used_credits) INTO current_balance
  FROM public.user_credits
  WHERE user_id = _user_id
  FOR UPDATE; -- ROW LOCK
  
  balance_before := current_balance;
  
  -- Check if user has enough credits
  IF current_balance IS NULL OR current_balance < _amount THEN
    RETURN FALSE;
  END IF;
  
  -- Deduct credits
  UPDATE public.user_credits
  SET used_credits = used_credits + _amount,
      updated_at = now()
  WHERE user_id = _user_id;
  
  -- Get balance after
  SELECT (total_credits - used_credits) INTO balance_after
  FROM public.user_credits
  WHERE user_id = _user_id;
  
  -- Insert transaction record
  INSERT INTO public.credit_transactions (user_id, amount, transaction_type, reference_id)
  VALUES (_user_id, -_amount, 'usage', _reference_id);

  -- AUDIT LOG
  INSERT INTO credit_audit_log (
    user_id, action, amount, balance_before, balance_after,
    source, transaction_type, reference_id, admin_user_id
  ) VALUES (
    _user_id, 'deduct', _amount, balance_before, balance_after,
    CASE WHEN admin_id IS NOT NULL THEN 'admin' ELSE 'system' END,
    'usage', _reference_id, admin_id
  );
  
  RETURN TRUE;
END;
$$;

-- 5. CREATE FUNCTION TO CHECK AND MARK TRANSACTION AS PROCESSED (IDEMPOTENCY)
CREATE OR REPLACE FUNCTION public.process_payment_transaction(
  _transaction_id UUID,
  _credits_to_add INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  transaction_record RECORD;
  lock_id UUID := gen_random_uuid();
  result JSONB;
BEGIN
  -- CRITICAL: Lock and check if already processed (IDEMPOTENCY)
  SELECT * INTO transaction_record
  FROM payment_transactions
  WHERE id = _transaction_id
  FOR UPDATE; -- LOCK ROW
  
  -- Already processed?
  IF transaction_record.processed_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Transaction already processed',
      'processed_at', transaction_record.processed_at,
      'credits_added', transaction_record.credits_added
    );
  END IF;

  -- Transaction must be completed
  IF transaction_record.status != 'completed' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Transaction not completed yet',
      'status', transaction_record.status
    );
  END IF;

  -- Mark as processing (lock)
  UPDATE payment_transactions
  SET processing_lock_id = lock_id
  WHERE id = _transaction_id;

  -- Add credits
  PERFORM add_credits(
    transaction_record.user_id,
    _credits_to_add,
    'purchase',
    format('Purchase %s package', transaction_record.subscription_plan),
    _transaction_id
  );

  -- Mark as processed
  UPDATE payment_transactions
  SET 
    processed_at = NOW(),
    credits_added = _credits_to_add,
    processing_lock_id = NULL
  WHERE id = _transaction_id;

  RETURN jsonb_build_object(
    'success', true,
    'credits_added', _credits_to_add,
    'user_id', transaction_record.user_id
  );
  
EXCEPTION WHEN OTHERS THEN
  -- Clean up lock on error
  UPDATE payment_transactions
  SET processing_lock_id = NULL
  WHERE id = _transaction_id;
  
  RAISE;
END;
$$;

-- 6. CREATE TRIGGER TO AUTO-LOG USER_CREDITS CHANGES
CREATE OR REPLACE FUNCTION log_user_credits_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Only log if credits actually changed
  IF (OLD.total_credits != NEW.total_credits) OR (OLD.used_credits != NEW.used_credits) THEN
    INSERT INTO credit_audit_log (
      user_id, 
      action, 
      amount,
      balance_before,
      balance_after,
      source,
      metadata
    ) VALUES (
      NEW.user_id,
      CASE 
        WHEN NEW.total_credits > OLD.total_credits THEN 'add'
        WHEN NEW.used_credits > OLD.used_credits THEN 'deduct'
        ELSE 'update'
      END,
      ABS((NEW.total_credits - NEW.used_credits) - (OLD.total_credits - OLD.used_credits)),
      (OLD.total_credits - OLD.used_credits),
      (NEW.total_credits - NEW.used_credits),
      'trigger',
      jsonb_build_object(
        'total_credits_before', OLD.total_credits,
        'total_credits_after', NEW.total_credits,
        'used_credits_before', OLD.used_credits,
        'used_credits_after', NEW.used_credits
      )
    );
  END IF;
  
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_user_credits_change ON user_credits;
CREATE TRIGGER on_user_credits_change
  AFTER UPDATE ON user_credits
  FOR EACH ROW
  EXECUTE FUNCTION log_user_credits_change();

COMMENT ON TABLE credit_audit_log IS 'Comprehensive audit trail for all credit operations';
COMMENT ON FUNCTION process_payment_transaction IS 'Idempotent payment processing with row-level locking';
COMMENT ON FUNCTION add_credits IS 'Add credits with locking, audit logging, and security checks';
COMMENT ON FUNCTION deduct_credit IS 'Deduct credits with locking, audit logging, and security checks';