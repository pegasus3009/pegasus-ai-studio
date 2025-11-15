-- ==================================================
-- FRAUD DETECTION SYSTEM
-- ==================================================

-- 1. CREATE FRAUD ALERTS TABLE
CREATE TABLE IF NOT EXISTS fraud_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type TEXT NOT NULL, -- 'duplicate_ip', 'rapid_purchase', 'abnormal_usage', 'suspicious_refund'
  severity TEXT NOT NULL DEFAULT 'medium', -- 'low', 'medium', 'high', 'critical'
  user_ids UUID[] NOT NULL,
  description TEXT NOT NULL,
  metadata JSONB,
  is_resolved BOOLEAN DEFAULT false,
  resolved_by UUID REFERENCES auth.users,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fraud_alerts_created_at ON fraud_alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_fraud_alerts_severity ON fraud_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_fraud_alerts_resolved ON fraud_alerts(is_resolved);

-- RLS for fraud_alerts
ALTER TABLE fraud_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view all fraud alerts" ON fraud_alerts;
CREATE POLICY "Admins can view all fraud alerts"
  ON fraud_alerts FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "System can insert fraud alerts" ON fraud_alerts;
CREATE POLICY "System can insert fraud alerts"
  ON fraud_alerts FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admins can update fraud alerts" ON fraud_alerts;
CREATE POLICY "Admins can update fraud alerts"
  ON fraud_alerts FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- 2. ADD IP TRACKING TO PAYMENT_TRANSACTIONS
ALTER TABLE payment_transactions 
ADD COLUMN IF NOT EXISTS ip_address TEXT,
ADD COLUMN IF NOT EXISTS user_agent TEXT;

CREATE INDEX IF NOT EXISTS idx_payment_transactions_ip ON payment_transactions(ip_address);

-- 3. FRAUD DETECTION FUNCTION: DUPLICATE IP ADDRESSES
CREATE OR REPLACE FUNCTION detect_duplicate_ip_signups()
RETURNS TABLE(
  ip_address TEXT,
  user_count BIGINT,
  user_ids UUID[],
  first_seen TIMESTAMPTZ,
  last_seen TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = 'public'
AS $$
  -- Find IPs with multiple account signups in last 7 days
  SELECT 
    cal.ip_address,
    COUNT(DISTINCT cal.user_id) as user_count,
    ARRAY_AGG(DISTINCT cal.user_id) as user_ids,
    MIN(cal.created_at) as first_seen,
    MAX(cal.created_at) as last_seen
  FROM credit_audit_log cal
  WHERE cal.action = 'add'
    AND cal.transaction_type = 'welcome'
    AND cal.ip_address IS NOT NULL
    AND cal.created_at > NOW() - INTERVAL '7 days'
  GROUP BY cal.ip_address
  HAVING COUNT(DISTINCT cal.user_id) >= 3
  ORDER BY user_count DESC;
$$;

-- 4. FRAUD DETECTION FUNCTION: RAPID PURCHASES
CREATE OR REPLACE FUNCTION detect_rapid_purchases()
RETURNS TABLE(
  user_id UUID,
  purchase_count BIGINT,
  total_amount NUMERIC,
  first_purchase TIMESTAMPTZ,
  last_purchase TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = 'public'
AS $$
  -- Find users with 3+ purchases in last hour
  SELECT 
    pt.user_id,
    COUNT(*) as purchase_count,
    SUM(pt.amount) as total_amount,
    MIN(pt.created_at) as first_purchase,
    MAX(pt.created_at) as last_purchase
  FROM payment_transactions pt
  WHERE pt.status = 'completed'
    AND pt.created_at > NOW() - INTERVAL '1 hour'
  GROUP BY pt.user_id
  HAVING COUNT(*) >= 3
  ORDER BY purchase_count DESC;
$$;

-- 5. FRAUD DETECTION FUNCTION: ABNORMAL CREDIT USAGE
CREATE OR REPLACE FUNCTION detect_abnormal_usage()
RETURNS TABLE(
  user_id UUID,
  credits_used BIGINT,
  usage_rate NUMERIC,
  account_age_hours NUMERIC
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = 'public'
AS $$
  -- Find users using credits abnormally fast (100+ credits in first 24 hours)
  SELECT 
    uc.user_id,
    uc.used_credits,
    ROUND(uc.used_credits::NUMERIC / GREATEST(EXTRACT(EPOCH FROM (NOW() - p.created_at))/3600, 1), 2) as usage_rate,
    ROUND(EXTRACT(EPOCH FROM (NOW() - p.created_at))/3600, 2) as account_age_hours
  FROM user_credits uc
  JOIN profiles p ON p.id = uc.user_id
  WHERE p.created_at > NOW() - INTERVAL '24 hours'
    AND uc.used_credits >= 50
    AND EXTRACT(EPOCH FROM (NOW() - p.created_at))/3600 < 24
  ORDER BY usage_rate DESC;
$$;

-- 6. FRAUD DETECTION FUNCTION: SUSPICIOUS REFUND PATTERNS
CREATE OR REPLACE FUNCTION detect_suspicious_refunds()
RETURNS TABLE(
  user_id UUID,
  refund_count BIGINT,
  total_refunded NUMERIC,
  first_refund TIMESTAMPTZ,
  last_refund TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = 'public'
AS $$
  -- Find users with multiple refunds in last 30 days
  SELECT 
    pt.user_id,
    COUNT(*) as refund_count,
    SUM(pt.amount) as total_refunded,
    MIN(pt.updated_at) as first_refund,
    MAX(pt.updated_at) as last_refund
  FROM payment_transactions pt
  WHERE pt.status = 'refunded'
    AND pt.updated_at > NOW() - INTERVAL '30 days'
  GROUP BY pt.user_id
  HAVING COUNT(*) >= 2
  ORDER BY refund_count DESC;
$$;

-- 7. MASTER FRAUD DETECTION FUNCTION
CREATE OR REPLACE FUNCTION run_fraud_detection()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  alerts_created INTEGER := 0;
  duplicate_ip_record RECORD;
  rapid_purchase_record RECORD;
  abnormal_usage_record RECORD;
  suspicious_refund_record RECORD;
  alert_id UUID;
BEGIN
  -- Check for duplicate IP signups
  FOR duplicate_ip_record IN SELECT * FROM detect_duplicate_ip_signups() LOOP
    -- Check if alert already exists for this IP in last 24 hours
    IF NOT EXISTS (
      SELECT 1 FROM fraud_alerts 
      WHERE alert_type = 'duplicate_ip' 
        AND metadata->>'ip_address' = duplicate_ip_record.ip_address
        AND created_at > NOW() - INTERVAL '24 hours'
        AND is_resolved = false
    ) THEN
      INSERT INTO fraud_alerts (alert_type, severity, user_ids, description, metadata)
      VALUES (
        'duplicate_ip',
        CASE 
          WHEN duplicate_ip_record.user_count >= 5 THEN 'high'
          WHEN duplicate_ip_record.user_count >= 3 THEN 'medium'
          ELSE 'low'
        END,
        duplicate_ip_record.user_ids,
        format('Detected %s accounts from same IP address', duplicate_ip_record.user_count),
        jsonb_build_object(
          'ip_address', duplicate_ip_record.ip_address,
          'user_count', duplicate_ip_record.user_count,
          'first_seen', duplicate_ip_record.first_seen,
          'last_seen', duplicate_ip_record.last_seen
        )
      )
      RETURNING id INTO alert_id;
      
      -- Notify admins
      PERFORM notify_admins(
        '🚨 Fraud Alert: Duplicate IP',
        format('Detected %s accounts from IP %s', duplicate_ip_record.user_count, duplicate_ip_record.ip_address),
        'warning',
        'fraud_alert',
        alert_id
      );
      
      alerts_created := alerts_created + 1;
    END IF;
  END LOOP;

  -- Check for rapid purchases
  FOR rapid_purchase_record IN SELECT * FROM detect_rapid_purchases() LOOP
    IF NOT EXISTS (
      SELECT 1 FROM fraud_alerts 
      WHERE alert_type = 'rapid_purchase' 
        AND user_ids @> ARRAY[rapid_purchase_record.user_id]
        AND created_at > NOW() - INTERVAL '1 hour'
        AND is_resolved = false
    ) THEN
      INSERT INTO fraud_alerts (alert_type, severity, user_ids, description, metadata)
      VALUES (
        'rapid_purchase',
        CASE 
          WHEN rapid_purchase_record.purchase_count >= 5 THEN 'critical'
          WHEN rapid_purchase_record.purchase_count >= 3 THEN 'high'
          ELSE 'medium'
        END,
        ARRAY[rapid_purchase_record.user_id],
        format('%s rapid purchases totaling %s in 1 hour', rapid_purchase_record.purchase_count, rapid_purchase_record.total_amount),
        jsonb_build_object(
          'purchase_count', rapid_purchase_record.purchase_count,
          'total_amount', rapid_purchase_record.total_amount,
          'first_purchase', rapid_purchase_record.first_purchase,
          'last_purchase', rapid_purchase_record.last_purchase
        )
      )
      RETURNING id INTO alert_id;
      
      PERFORM notify_admins(
        '🚨 Fraud Alert: Rapid Purchase',
        format('User made %s purchases in 1 hour', rapid_purchase_record.purchase_count),
        'error',
        'fraud_alert',
        alert_id
      );
      
      alerts_created := alerts_created + 1;
    END IF;
  END LOOP;

  -- Check for abnormal usage
  FOR abnormal_usage_record IN SELECT * FROM detect_abnormal_usage() LOOP
    IF NOT EXISTS (
      SELECT 1 FROM fraud_alerts 
      WHERE alert_type = 'abnormal_usage' 
        AND user_ids @> ARRAY[abnormal_usage_record.user_id]
        AND created_at > NOW() - INTERVAL '6 hours'
        AND is_resolved = false
    ) THEN
      INSERT INTO fraud_alerts (alert_type, severity, user_ids, description, metadata)
      VALUES (
        'abnormal_usage',
        CASE 
          WHEN abnormal_usage_record.usage_rate > 50 THEN 'critical'
          WHEN abnormal_usage_record.usage_rate > 20 THEN 'high'
          ELSE 'medium'
        END,
        ARRAY[abnormal_usage_record.user_id],
        format('Used %s credits at rate of %s/hour in first 24h', abnormal_usage_record.credits_used, abnormal_usage_record.usage_rate),
        jsonb_build_object(
          'credits_used', abnormal_usage_record.credits_used,
          'usage_rate', abnormal_usage_record.usage_rate,
          'account_age_hours', abnormal_usage_record.account_age_hours
        )
      )
      RETURNING id INTO alert_id;
      
      PERFORM notify_admins(
        '🚨 Fraud Alert: Abnormal Usage',
        format('New account burning credits at %s/hour', abnormal_usage_record.usage_rate),
        'warning',
        'fraud_alert',
        alert_id
      );
      
      alerts_created := alerts_created + 1;
    END IF;
  END LOOP;

  -- Check for suspicious refunds
  FOR suspicious_refund_record IN SELECT * FROM detect_suspicious_refunds() LOOP
    IF NOT EXISTS (
      SELECT 1 FROM fraud_alerts 
      WHERE alert_type = 'suspicious_refund' 
        AND user_ids @> ARRAY[suspicious_refund_record.user_id]
        AND created_at > NOW() - INTERVAL '24 hours'
        AND is_resolved = false
    ) THEN
      INSERT INTO fraud_alerts (alert_type, severity, user_ids, description, metadata)
      VALUES (
        'suspicious_refund',
        CASE 
          WHEN suspicious_refund_record.refund_count >= 3 THEN 'high'
          ELSE 'medium'
        END,
        ARRAY[suspicious_refund_record.user_id],
        format('%s refunds totaling %s in 30 days', suspicious_refund_record.refund_count, suspicious_refund_record.total_refunded),
        jsonb_build_object(
          'refund_count', suspicious_refund_record.refund_count,
          'total_refunded', suspicious_refund_record.total_refunded,
          'first_refund', suspicious_refund_record.first_refund,
          'last_refund', suspicious_refund_record.last_refund
        )
      )
      RETURNING id INTO alert_id;
      
      PERFORM notify_admins(
        '🚨 Fraud Alert: Suspicious Refunds',
        format('User has %s refunds in 30 days', suspicious_refund_record.refund_count),
        'warning',
        'fraud_alert',
        alert_id
      );
      
      alerts_created := alerts_created + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'alerts_created', alerts_created,
    'timestamp', NOW()
  );
END;
$$;

COMMENT ON TABLE fraud_alerts IS 'Stores fraud detection alerts for admin review';
COMMENT ON FUNCTION run_fraud_detection IS 'Runs all fraud detection checks and creates alerts';
COMMENT ON FUNCTION detect_duplicate_ip_signups IS 'Detects multiple accounts from same IP';
COMMENT ON FUNCTION detect_rapid_purchases IS 'Detects rapid purchase patterns';
COMMENT ON FUNCTION detect_abnormal_usage IS 'Detects abnormal credit usage rates';
COMMENT ON FUNCTION detect_suspicious_refunds IS 'Detects suspicious refund patterns';