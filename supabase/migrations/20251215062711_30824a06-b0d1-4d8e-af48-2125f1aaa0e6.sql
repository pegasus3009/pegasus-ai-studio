
-- 1. Update referral signup bonus from 20 to 5 credits with fraud checks
CREATE OR REPLACE FUNCTION public.grant_referral_signup_bonus()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  ip_count INTEGER;
  signup_ip TEXT;
BEGIN
  -- Get IP from audit log (most recent welcome credit entry)
  SELECT ip_address INTO signup_ip
  FROM credit_audit_log
  WHERE user_id = NEW.referred_user_id
    AND transaction_type = 'welcome'
  ORDER BY created_at DESC
  LIMIT 1;
  
  -- Check if this IP has too many accounts (fraud prevention)
  IF signup_ip IS NOT NULL THEN
    SELECT COUNT(DISTINCT user_id) INTO ip_count
    FROM credit_audit_log
    WHERE ip_address = signup_ip
      AND transaction_type = 'welcome'
      AND created_at > NOW() - INTERVAL '7 days';
    
    -- Block bonus if IP has 3+ accounts in last 7 days
    IF ip_count >= 3 THEN
      -- Create fraud alert
      INSERT INTO fraud_alerts (alert_type, severity, user_ids, description, metadata)
      VALUES (
        'referral_abuse',
        'high',
        ARRAY[NEW.referrer_id, NEW.referred_user_id],
        'Referral bonus blocked: Multiple accounts from same IP',
        jsonb_build_object(
          'ip_address', signup_ip,
          'ip_account_count', ip_count,
          'referrer_id', NEW.referrer_id,
          'referred_user_id', NEW.referred_user_id
        )
      );
      
      -- Mark referral as pending (bonus blocked)
      UPDATE public.referrals 
      SET status = 'pending_review',
          referral_bonus_granted = 0
      WHERE id = NEW.id;
      
      RETURN NEW;
    END IF;
  END IF;

  -- Grant reduced bonus: 5 credits instead of 20
  INSERT INTO public.user_credits (user_id, total_credits, used_credits)
  VALUES (NEW.referrer_id, 5, 0)
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    total_credits = user_credits.total_credits + 5,
    updated_at = now();
  
  -- Record the transaction
  INSERT INTO public.credit_transactions (
    user_id, 
    amount, 
    transaction_type, 
    description,
    reference_id
  ) VALUES (
    NEW.referrer_id, 
    5, 
    'referral_signup', 
    'Referral signup bonus',
    NEW.id
  );
  
  -- Update referral record with new amount
  UPDATE public.referrals 
  SET referral_bonus_granted = 5
  WHERE id = NEW.id;
  
  RETURN NEW;
END;
$function$;

-- 2. Update referral topup bonus from 20% to 10%
CREATE OR REPLACE FUNCTION public.grant_referral_topup_bonus()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  referrer_user_id uuid;
  bonus_amount integer;
  topup_credits integer;
BEGIN
  -- Only process completed credit purchase transactions
  IF NEW.status = 'completed' AND 
     NEW.transaction_type = 'credit_purchase' AND 
     OLD.status = 'pending' THEN
    
    -- Get the referrer from referrals table
    SELECT referrer_id INTO referrer_user_id
    FROM public.referrals
    WHERE referred_user_id = NEW.user_id
    AND status = 'completed'
    LIMIT 1;
    
    -- If this user was referred by someone
    IF referrer_user_id IS NOT NULL THEN
      -- Find out how many credits were purchased
      SELECT cp.credits INTO topup_credits
      FROM public.credit_packages cp
      WHERE cp.name = NEW.subscription_plan
      LIMIT 1;
      
      -- Calculate 10% bonus (reduced from 20%)
      IF topup_credits IS NOT NULL THEN
        bonus_amount := FLOOR(topup_credits * 0.1);
        
        -- Cap bonus at 50 credits per transaction
        bonus_amount := LEAST(bonus_amount, 50);
        
        -- Grant bonus to referrer
        INSERT INTO public.user_credits (user_id, total_credits, used_credits)
        VALUES (referrer_user_id, bonus_amount, 0)
        ON CONFLICT (user_id) 
        DO UPDATE SET 
          total_credits = user_credits.total_credits + bonus_amount,
          updated_at = now();
        
        -- Record the transaction
        INSERT INTO public.credit_transactions (
          user_id, 
          amount, 
          transaction_type, 
          description,
          reference_id
        ) VALUES (
          referrer_user_id, 
          bonus_amount, 
          'referral_topup_bonus', 
          'Referral topup bonus (10%)',
          NEW.id
        );
        
        -- Update referral record
        UPDATE public.referrals 
        SET topup_bonus_granted = topup_bonus_granted + bonus_amount
        WHERE referred_user_id = NEW.user_id
        AND referrer_id = referrer_user_id;
      END IF;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;

-- 3. Update daily login bonus - cap at 3 credits max
CREATE OR REPLACE FUNCTION public.get_streak_bonus(streak_days integer)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
AS $function$
BEGIN
  -- Reduced bonus: max 3 credits (was 5)
  IF streak_days >= 7 THEN
    RETURN 3;
  ELSIF streak_days >= 5 THEN
    RETURN 2;
  ELSIF streak_days >= 3 THEN
    RETURN 2;
  ELSE
    RETURN 1;
  END IF;
END;
$function$;

-- 4. Update weekly leaderboard rewards - reduce by 50%
CREATE OR REPLACE FUNCTION public.process_weekly_leaderboard_reset()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _week_start DATE;
  _week_end DATE;
  _user RECORD;
  _rank INTEGER := 0;
  _reward_xp INTEGER;
  _reward_credits INTEGER;
  _processed_count INTEGER := 0;
BEGIN
  _week_end := CURRENT_DATE - 1;
  _week_start := _week_end - 6;
  
  IF EXISTS (
    SELECT 1 FROM weekly_leaderboard_history 
    WHERE week_end = _week_end
    LIMIT 1
  ) THEN
    RETURN json_build_object('success', false, 'message', 'Already processed this week');
  END IF;
  
  FOR _user IN 
    SELECT 
      ux.user_id,
      ux.total_xp,
      ux.xp_earned_this_week
    FROM user_xp ux
    WHERE ux.xp_earned_this_week > 0
    ORDER BY ux.xp_earned_this_week DESC, ux.total_xp DESC
    LIMIT 10
  LOOP
    _rank := _rank + 1;
    
    -- Reduced rewards by 50%
    CASE _rank
      WHEN 1 THEN _reward_xp := 250; _reward_credits := 25;
      WHEN 2 THEN _reward_xp := 150; _reward_credits := 15;
      WHEN 3 THEN _reward_xp := 100; _reward_credits := 10;
      WHEN 4 THEN _reward_xp := 50; _reward_credits := 5;
      WHEN 5 THEN _reward_xp := 50; _reward_credits := 5;
      ELSE _reward_xp := 25; _reward_credits := 3;
    END CASE;
    
    INSERT INTO weekly_leaderboard_history (
      week_start, week_end, user_id, rank, total_xp, 
      xp_earned_this_week, reward_xp, reward_credits
    ) VALUES (
      _week_start, _week_end, _user.user_id, _rank, _user.total_xp,
      _user.xp_earned_this_week, _reward_xp, _reward_credits
    );
    
    UPDATE user_xp 
    SET total_xp = total_xp + _reward_xp
    WHERE user_id = _user.user_id;
    
    UPDATE user_credits 
    SET total_credits = total_credits + _reward_credits
    WHERE user_id = _user.user_id;
    
    INSERT INTO notifications (user_id, type, title, message)
    VALUES (
      _user.user_id,
      'achievement',
      'Phần thưởng Leaderboard tuần!',
      'Chúc mừng! Bạn đạt hạng ' || _rank || ' tuần này và nhận được ' || 
      _reward_xp || ' XP + ' || _reward_credits || ' credits!'
    );
    
    _processed_count := _processed_count + 1;
  END LOOP;
  
  UPDATE user_xp 
  SET xp_earned_this_week = 0, last_week_reset = CURRENT_DATE;
  
  RETURN json_build_object(
    'success', true, 
    'processed_count', _processed_count,
    'week_start', _week_start,
    'week_end', _week_end
  );
END;
$function$;

-- 5. Add function to detect suspicious users
CREATE OR REPLACE FUNCTION public.get_suspicious_credit_users()
RETURNS TABLE(
  user_id uuid,
  email text,
  full_name text,
  total_credits integer,
  used_credits integer,
  available_credits integer,
  free_credits_received bigint,
  paid_credits bigint,
  referral_credits bigint,
  code_credits bigint,
  has_payment boolean,
  account_age_days integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT 
    uc.user_id,
    (SELECT auth.users.email FROM auth.users WHERE auth.users.id = uc.user_id) as email,
    p.full_name,
    uc.total_credits,
    uc.used_credits,
    (uc.total_credits - uc.used_credits) as available_credits,
    COALESCE((
      SELECT SUM(ct.amount) 
      FROM credit_transactions ct 
      WHERE ct.user_id = uc.user_id 
        AND ct.transaction_type IN ('daily', 'daily_login', 'welcome', 'leaderboard')
    ), 0) as free_credits_received,
    COALESCE((
      SELECT SUM(ct.amount) 
      FROM credit_transactions ct 
      WHERE ct.user_id = uc.user_id 
        AND ct.transaction_type = 'purchase'
    ), 0) as paid_credits,
    COALESCE((
      SELECT SUM(ct.amount) 
      FROM credit_transactions ct 
      WHERE ct.user_id = uc.user_id 
        AND ct.transaction_type IN ('referral_signup', 'referral_topup_bonus')
    ), 0) as referral_credits,
    COALESCE((
      SELECT SUM(ct.amount) 
      FROM credit_transactions ct 
      WHERE ct.user_id = uc.user_id 
        AND ct.transaction_type = 'bonus'
    ), 0) as code_credits,
    EXISTS(
      SELECT 1 FROM payment_transactions pt 
      WHERE pt.user_id = uc.user_id AND pt.status = 'completed'
    ) as has_payment,
    EXTRACT(DAY FROM NOW() - p.created_at)::integer as account_age_days
  FROM user_credits uc
  LEFT JOIN profiles p ON p.id = uc.user_id
  WHERE (uc.total_credits - uc.used_credits) >= 30
  ORDER BY (uc.total_credits - uc.used_credits) DESC;
$function$;

-- 6. Add 'pending_review' to referral status options (update check if exists)
-- Note: status is text column, no constraint needed

-- 7. Deactivate high-use credit codes
UPDATE credit_codes 
SET is_active = false 
WHERE max_uses > 10 
  AND current_uses >= 5;

-- 8. Update claim_daily_credits to use reduced amount (3 credits)
CREATE OR REPLACE FUNCTION public.claim_daily_credits(_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  already_claimed BOOLEAN;
  daily_amount INTEGER := 3;  -- Confirmed 3 credits
BEGIN
  SELECT EXISTS(
    SELECT 1 FROM daily_free_credits 
    WHERE user_id = _user_id AND claim_date = CURRENT_DATE
  ) INTO already_claimed;
  
  IF already_claimed THEN
    RETURN jsonb_build_object('success', false, 'message', 'Already claimed today');
  END IF;
  
  INSERT INTO daily_free_credits (user_id, claim_date, credits_claimed)
  VALUES (_user_id, CURRENT_DATE, daily_amount);
  
  PERFORM add_credits(_user_id, daily_amount, 'daily', 'Daily free credits');
  
  RETURN jsonb_build_object('success', true, 'credits_added', daily_amount);
END;
$function$;
