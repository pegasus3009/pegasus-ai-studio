-- Fix redeem_credit_code to add credits directly without calling add_credits function
DROP FUNCTION IF EXISTS redeem_credit_code(text);

CREATE OR REPLACE FUNCTION redeem_credit_code(p_code text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code_record credit_codes%ROWTYPE;
  v_user_id uuid;
  v_credit_amount integer;
  v_already_redeemed boolean;
  v_balance_before integer;
  v_balance_after integer;
BEGIN
  -- Get current user ID
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Bạn cần đăng nhập để sử dụng mã credit'
    );
  END IF;

  -- Get and lock the credit code record
  SELECT * INTO v_code_record
  FROM credit_codes
  WHERE code = UPPER(p_code)
  FOR UPDATE;

  -- Check if code exists
  IF NOT FOUND THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Mã credit không tồn tại'
    );
  END IF;

  -- Check if code is active
  IF NOT v_code_record.is_active THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Mã credit đã bị vô hiệu hóa'
    );
  END IF;

  -- Check if code has expired
  IF v_code_record.expires_at IS NOT NULL AND v_code_record.expires_at < NOW() THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Mã credit đã hết hạn'
    );
  END IF;

  -- Check if user has already redeemed this code
  SELECT EXISTS(
    SELECT 1 FROM credit_code_redemptions
    WHERE code_id = v_code_record.id AND user_id = v_user_id
  ) INTO v_already_redeemed;

  IF v_already_redeemed THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Bạn đã sử dụng mã credit này rồi'
    );
  END IF;

  -- Check if code has reached max uses
  IF v_code_record.current_uses >= v_code_record.max_uses THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Mã credit đã hết lượt sử dụng'
    );
  END IF;

  v_credit_amount := v_code_record.credit_amount;

  -- Get balance before (lock the row)
  SELECT COALESCE((total_credits - used_credits), 0) INTO v_balance_before
  FROM user_credits
  WHERE user_id = v_user_id
  FOR UPDATE;

  -- Add credits directly (inline the logic)
  INSERT INTO user_credits (user_id, total_credits, used_credits)
  VALUES (v_user_id, v_credit_amount, 0)
  ON CONFLICT (user_id)
  DO UPDATE SET 
    total_credits = user_credits.total_credits + v_credit_amount,
    updated_at = NOW();

  -- Get balance after
  SELECT (total_credits - used_credits) INTO v_balance_after
  FROM user_credits
  WHERE user_id = v_user_id;

  -- Create credit transaction record
  INSERT INTO credit_transactions (user_id, amount, transaction_type, description, reference_id)
  VALUES (v_user_id, v_credit_amount, 'credit_code', 'Sử dụng mã credit: ' || p_code, v_code_record.id);

  -- Create audit log
  INSERT INTO credit_audit_log (
    user_id, action, amount, balance_before, balance_after,
    source, transaction_type, reference_id
  ) VALUES (
    v_user_id, 'add', v_credit_amount, COALESCE(v_balance_before, 0), v_balance_after,
    'credit_code', 'credit_code', v_code_record.id
  );

  -- Create redemption record
  INSERT INTO credit_code_redemptions (code_id, user_id, credit_amount)
  VALUES (v_code_record.id, v_user_id, v_credit_amount);

  -- Increment current uses
  UPDATE credit_codes
  SET current_uses = current_uses + 1
  WHERE id = v_code_record.id;

  RETURN json_build_object(
    'success', true,
    'message', format('Đã cộng %s credits vào tài khoản của bạn!', v_credit_amount),
    'credit_amount', v_credit_amount
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Có lỗi xảy ra khi sử dụng mã credit: ' || SQLERRM
    );
END;
$$;