-- Update referrals table to track bonus amounts
ALTER TABLE public.referrals 
ADD COLUMN IF NOT EXISTS referral_bonus_granted integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS topup_bonus_granted integer DEFAULT 0;

-- Function to grant referral bonus (20 credits) when someone signs up
CREATE OR REPLACE FUNCTION grant_referral_signup_bonus()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to automatically grant signup bonus when referral status becomes completed
DROP TRIGGER IF EXISTS on_referral_completed ON public.referrals;
CREATE TRIGGER on_referral_completed
  AFTER UPDATE ON public.referrals
  FOR EACH ROW
  WHEN (OLD.status = 'pending' AND NEW.status = 'completed' AND NEW.referral_bonus_granted = 0)
  EXECUTE FUNCTION grant_referral_signup_bonus();

-- Function to grant topup bonus (20% of topup amount) to referrer
CREATE OR REPLACE FUNCTION grant_referral_topup_bonus()
RETURNS TRIGGER AS $$
DECLARE
  referrer_user_id uuid;
  bonus_amount integer;
  topup_credits integer;
BEGIN
  -- Only process completed credit purchase transactions
  IF NEW.status = 'completed' AND 
     NEW.transaction_type = 'credit_purchase' AND 
     OLD.status = 'pending' THEN
    
    -- Get the referrer from referrals table (the person who referred this user)
    SELECT referrer_id INTO referrer_user_id
    FROM public.referrals
    WHERE referred_user_id = NEW.user_id
    AND status = 'completed'
    LIMIT 1;
    
    -- If this user was referred by someone
    IF referrer_user_id IS NOT NULL THEN
      -- Find out how many credits were purchased by looking at credit_packages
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
        
        -- Update referral record to track total topup bonus
        UPDATE public.referrals 
        SET topup_bonus_granted = topup_bonus_granted + bonus_amount
        WHERE referred_user_id = NEW.user_id
        AND referrer_id = referrer_user_id;
      END IF;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to grant topup bonus when payment is completed
DROP TRIGGER IF EXISTS on_credit_purchase_completed ON public.payment_transactions;
CREATE TRIGGER on_credit_purchase_completed
  AFTER UPDATE ON public.payment_transactions
  FOR EACH ROW
  EXECUTE FUNCTION grant_referral_topup_bonus();