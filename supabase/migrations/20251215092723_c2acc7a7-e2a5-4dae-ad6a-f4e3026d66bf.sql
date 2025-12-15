
-- =====================================================
-- FIX WELCOME CREDITS BUG: Remove duplicate welcome credits
-- =====================================================

-- Step 1: Calculate excess credits for each affected user and update their balance
DO $$
DECLARE
  affected_user RECORD;
  excess_credits INTEGER;
BEGIN
  -- Find all users with duplicate welcome transactions
  FOR affected_user IN 
    SELECT 
      user_id,
      COUNT(*) as welcome_count,
      SUM(amount) as total_welcome,
      (SUM(amount) - 5) as excess_amount
    FROM credit_transactions
    WHERE transaction_type = 'welcome'
    GROUP BY user_id
    HAVING COUNT(*) > 1
  LOOP
    excess_credits := affected_user.excess_amount;
    
    -- Deduct excess credits from user_credits
    IF excess_credits > 0 THEN
      UPDATE user_credits 
      SET 
        used_credits = used_credits + excess_credits,
        updated_at = NOW()
      WHERE user_id = affected_user.user_id;
      
      -- Log the correction
      INSERT INTO credit_transactions (
        user_id, 
        amount, 
        transaction_type, 
        description
      ) VALUES (
        affected_user.user_id, 
        -excess_credits, 
        'usage', 
        'System correction: welcome credits bug fix - removed ' || excess_credits || ' duplicate credits'
      );
    END IF;
  END LOOP;
END $$;

-- Step 2: Delete duplicate welcome transactions (keep only the first one by created_at for each user)
DELETE FROM credit_transactions 
WHERE id IN (
  SELECT id FROM (
    SELECT 
      id,
      ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at ASC) as rn
    FROM credit_transactions
    WHERE transaction_type = 'welcome'
  ) ranked
  WHERE rn > 1
);

-- Step 3: Create a partial unique index to prevent future duplicates
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_welcome_credits_per_user 
ON credit_transactions (user_id) 
WHERE transaction_type = 'welcome';
