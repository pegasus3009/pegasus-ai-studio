import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.22.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const refundRequestSchema = z.object({
  transactionId: z.string().uuid("Invalid transaction ID format"),
  refundNote: z.string().trim().min(1, "Refund note is required").max(500, "Refund note cannot exceed 500 characters"),
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Get authenticated user from request
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Missing authorization header');
    }

    // Verify user is admin
    const token = authHeader.replace('Bearer ', '');
    const supabaseUser = createClient(
      supabaseUrl,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseUser.auth.getUser(token);
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    // Check if user is admin
    const { data: roles } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single();

    if (!roles) {
      throw new Error('Unauthorized: Admin access required');
    }

    // Validate input using zod schema
    const rawInput = await req.json();
    const validationResult = refundRequestSchema.safeParse(rawInput);
    
    if (!validationResult.success) {
      console.error('Input validation failed:', validationResult.error.errors);
      throw new Error(`Invalid input: ${validationResult.error.errors.map(e => e.message).join(', ')}`);
    }

    const { transactionId, refundNote } = validationResult.data;

    console.log(`[admin-refund] Admin ${user.id} refunding transaction ${transactionId}`);

    // Get transaction details
    const { data: transaction, error: txError } = await supabaseAdmin
      .from('payment_transactions')
      .select('*')
      .eq('id', transactionId)
      .single();

    if (txError || !transaction) {
      throw new Error('Transaction not found');
    }

    if (transaction.status !== 'completed') {
      throw new Error('Can only refund completed transactions');
    }

    if (transaction.status === 'refunded') {
      throw new Error('Transaction already refunded');
    }

    // Check if credits were already added
    if (!transaction.credits_added || transaction.credits_added <= 0) {
      throw new Error('No credits to refund for this transaction');
    }

    const creditsToRefund = transaction.credits_added;

    // Deduct credits using service role
    const { data: deductResult, error: deductError } = await supabaseAdmin.rpc('deduct_credit', {
      _user_id: transaction.user_id,
      _amount: creditsToRefund,
      _reference_id: transactionId
    });

    if (deductError) {
      console.error('[admin-refund] Deduct error:', deductError);
      throw new Error(`Failed to deduct credits: ${deductError.message}`);
    }

    if (!deductResult) {
      throw new Error('User does not have enough credits for refund');
    }

    // Update transaction status to refunded
    const { error: updateError } = await supabaseAdmin
      .from('payment_transactions')
      .update({
        status: 'refunded',
        admin_note: refundNote,
        updated_at: new Date().toISOString()
      })
      .eq('id', transactionId);

    if (updateError) {
      console.error('[admin-refund] Update error:', updateError);
      throw updateError;
    }

    // Log in audit trail
    await supabaseAdmin
      .from('credit_audit_log')
      .insert({
        user_id: transaction.user_id,
        action: 'refund',
        amount: creditsToRefund,
        source: 'admin',
        transaction_type: 'refund',
        reference_id: transactionId,
        admin_user_id: user.id,
        metadata: {
          refund_note: refundNote,
          original_amount: transaction.amount,
          currency: transaction.currency,
          subscription_plan: transaction.subscription_plan
        }
      });

    // Notify user about refund
    await supabaseAdmin.rpc('send_notification', {
      _user_id: transaction.user_id,
      _title: '💸 Hoàn tiền',
      _message: `Giao dịch của bạn đã được hoàn tiền. ${creditsToRefund} credits đã được trừ. Lý do: ${refundNote}`,
      _type: 'info',
      _reference_type: 'payment_transaction',
      _reference_id: transactionId
    });

    // Notify admins
    await supabaseAdmin.rpc('notify_admins', {
      _title: '💸 Hoàn tiền thành công',
      _message: `Admin đã hoàn tiền transaction ${transactionId} - Trừ ${creditsToRefund} credits`,
      _type: 'info',
      _reference_type: 'payment_transaction',
      _reference_id: transactionId
    });

    console.log(`[admin-refund] Successfully refunded ${creditsToRefund} credits for transaction ${transactionId}`);

    return new Response(
      JSON.stringify({
        success: true,
        creditsRefunded: creditsToRefund,
        message: 'Refund processed successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    );

  } catch (error) {
    console.error('[admin-refund] Error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400
      }
    );
  }
});
