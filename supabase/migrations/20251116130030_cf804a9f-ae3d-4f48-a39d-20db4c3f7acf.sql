-- Add SET search_path = public to trigger functions for defense in depth

-- 1. Update notify_style_status_change
CREATE OR REPLACE FUNCTION public.notify_style_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  -- Only notify if is_approved status changed
  IF OLD.is_approved IS DISTINCT FROM NEW.is_approved THEN
    IF NEW.is_approved = true THEN
      -- Approved notification
      PERFORM send_notification(
        NEW.user_id,
        'Phong cách được phê duyệt',
        format('Phong cách "%s" của bạn đã được phê duyệt và hiển thị trong thư viện!', NEW.name),
        'success',
        'creative_style',
        NEW.id
      );
    ELSE
      -- Rejected notification
      PERFORM send_notification(
        NEW.user_id,
        'Phong cách bị từ chối',
        format('Phong cách "%s" của bạn chưa được phê duyệt. Vui lòng thử lại với nội dung phù hợp hơn.', NEW.name),
        'warning',
        'creative_style',
        NEW.id
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;

-- 2. Update log_user_credits_change
CREATE OR REPLACE FUNCTION public.log_user_credits_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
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
$function$;

-- 3. Update grant_referral_signup_bonus
CREATE OR REPLACE FUNCTION public.grant_referral_signup_bonus()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  -- Grant 20 credits to the referrer
  INSERT INTO public.user_credits (user_id, total_credits, used_credits)
  VALUES (NEW.referrer_id, 20, 0)
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    total_credits = user_credits.total_credits + 20,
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
    20, 
    'referral_signup', 
    'Referral signup bonus',
    NEW.id
  );
  
  -- Update referral record
  UPDATE public.referrals 
  SET referral_bonus_granted = 20
  WHERE id = NEW.id;
  
  RETURN NEW;
END;
$function$;

-- 4. Update grant_referral_topup_bonus
CREATE OR REPLACE FUNCTION public.grant_referral_topup_bonus()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
      
      -- Calculate 20% bonus
      IF topup_credits IS NOT NULL THEN
        bonus_amount := FLOOR(topup_credits * 0.2);
        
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
          'Referral topup bonus (20%)',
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