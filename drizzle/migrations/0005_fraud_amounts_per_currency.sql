-- Fraud checks: report payment amounts per currency instead of adding VND, USD and PI together.
DROP FUNCTION IF EXISTS public.detect_rapid_purchases();
CREATE FUNCTION public.detect_rapid_purchases()
 RETURNS TABLE(user_id uuid, purchase_count bigint, total_amount jsonb, first_purchase timestamp with time zone, last_purchase timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- Find users with 3+ purchases in last hour; amounts are kept per currency
  SELECT c.user_id,
         SUM(c.cnt)::bigint AS purchase_count,
         jsonb_object_agg(c.currency, c.amount) AS total_amount,
         MIN(c.first_at) AS first_purchase,
         MAX(c.last_at) AS last_purchase
  FROM (
    SELECT pt.user_id, pt.currency, COUNT(*) AS cnt, SUM(pt.amount) AS amount,
           MIN(pt.created_at) AS first_at, MAX(pt.created_at) AS last_at
    FROM payment_transactions pt
    WHERE pt.status = 'completed'
      AND pt.created_at > NOW() - INTERVAL '1 hour'
    GROUP BY pt.user_id, pt.currency
  ) c
  GROUP BY c.user_id
  HAVING SUM(c.cnt) >= 3
  ORDER BY purchase_count DESC;
$function$;

DROP FUNCTION IF EXISTS public.detect_suspicious_refunds();
CREATE FUNCTION public.detect_suspicious_refunds()
 RETURNS TABLE(user_id uuid, refund_count bigint, total_refunded jsonb, first_refund timestamp with time zone, last_refund timestamp with time zone)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- Find users with multiple refunds in last 30 days; amounts are kept per currency
  SELECT c.user_id,
         SUM(c.cnt)::bigint AS refund_count,
         jsonb_object_agg(c.currency, c.amount) AS total_refunded,
         MIN(c.first_at) AS first_refund,
         MAX(c.last_at) AS last_refund
  FROM (
    SELECT pt.user_id, pt.currency, COUNT(*) AS cnt, SUM(pt.amount) AS amount,
           MIN(pt.updated_at) AS first_at, MAX(pt.updated_at) AS last_at
    FROM payment_transactions pt
    WHERE pt.status = 'refunded'
      AND pt.updated_at > NOW() - INTERVAL '30 days'
    GROUP BY pt.user_id, pt.currency
  ) c
  GROUP BY c.user_id
  HAVING SUM(c.cnt) >= 2
  ORDER BY refund_count DESC;
$function$;

CREATE OR REPLACE FUNCTION public.run_fraud_detection()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
        format('%s rapid purchases totaling %s in 1 hour', rapid_purchase_record.purchase_count, (SELECT string_agg(e.value || ' ' || e.key, ' + ' ORDER BY e.key) FROM jsonb_each_text(rapid_purchase_record.total_amount) e)),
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
        format('%s refunds totaling %s in 30 days', suspicious_refund_record.refund_count, (SELECT string_agg(e.value || ' ' || e.key, ' + ' ORDER BY e.key) FROM jsonb_each_text(suspicious_refund_record.total_refunded) e)),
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
$function$;
