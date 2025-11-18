import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface VietQRWebhookPayload {
  transaction_id: string;
  amount: number;
  description: string;
  transaction_date: string;
  reference_number: string;
  account_number: string;
  bank_bin: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('🔔 VietQR Webhook received from IP:', req.headers.get('x-forwarded-for') || req.headers.get('cf-connecting-ip'));

    // Verify webhook secret token
    const webhookSecret = Deno.env.get('VIETQR_WEBHOOK_SECRET');
    const providedSecret = req.headers.get('x-webhook-secret');

    if (!webhookSecret || !providedSecret || webhookSecret !== providedSecret) {
      console.error('❌ Webhook authentication failed');
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Rate limiting check - max 50 requests per minute
    const oneMinuteAgo = new Date(Date.now() - 60000).toISOString();
    const { count } = await supabaseClient
      .from('vietqr_transaction_logs')
      .select('*', { count: 'exact', head: true })
      .eq('check_type', 'webhook')
      .gte('created_at', oneMinuteAgo);

    if (count && count > 50) {
      console.error('Rate limit exceeded');
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const payload: VietQRWebhookPayload = await req.json();
    
    console.log('🔔 VietQR Webhook received:', {
      transaction_id: payload.transaction_id,
      amount: payload.amount,
      description: payload.description,
      date: payload.transaction_date
    });

    // Find matching pending transaction
    const { data: pendingTransactions, error: fetchError } = await supabaseClient
      .from('payment_transactions')
      .select('*')
      .eq('status', 'pending')
      .eq('payment_method', 'bank_transfer')
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()); // Last 24 hours

    if (fetchError) {
      throw new Error(`Failed to fetch pending transactions: ${fetchError.message}`);
    }

    console.log(`Found ${pendingTransactions?.length || 0} pending transactions to match`);

    let matchedTransaction = null;
    let matchedPendingTx = null;

    // Try to match with pending transactions
    for (const pendingTx of pendingTransactions || []) {
      const amountMatch = Math.abs(payload.amount - pendingTx.amount) < 1000;
      const txIdShort = pendingTx.id.substring(0, 8);
      const descriptionMatch = payload.description.toUpperCase().includes(txIdShort.toUpperCase());
      
      const txTime = new Date(payload.transaction_date).getTime();
      const createdTime = new Date(pendingTx.created_at).getTime();
      const timeMatch = Math.abs(txTime - createdTime) < (60 * 60 * 1000); // 1 hour

      if (amountMatch && descriptionMatch && timeMatch) {
        matchedTransaction = payload;
        matchedPendingTx = pendingTx;
        console.log('✅ Match found for transaction:', pendingTx.id);
        break;
      }
    }

    if (matchedPendingTx && matchedTransaction) {
      // Update transaction status to completed
      const { error: updateError } = await supabaseClient
        .from('payment_transactions')
        .update({
          status: 'completed',
          admin_note: `Webhook: Tự động xác minh qua VietQR - ${matchedTransaction.reference_number} - ${matchedTransaction.transaction_date}`
        })
        .eq('id', matchedPendingTx.id);

      if (updateError) throw updateError;

      // Send notification to user
      await supabaseClient.rpc('send_notification', {
        _user_id: matchedPendingTx.user_id,
        _title: 'Thanh toán thành công',
        _message: `Giao dịch ${matchedPendingTx.subscription_plan} đã được xác nhận tự động. Credits đã được cộng vào tài khoản của bạn.`,
        _type: 'payment_success',
        _reference_id: matchedPendingTx.id,
        _reference_type: 'payment_transaction'
      });

      // Process credit purchase via unified function (IDEMPOTENT)
      if (matchedPendingTx.transaction_type === 'credit_purchase') {
        console.log('[vietqr-webhook] Processing credit purchase for transaction:', matchedPendingTx.id);
        
        const { data: purchaseResult, error: purchaseError } = await supabaseClient.functions.invoke('purchase-credits', {
          body: { transactionId: matchedPendingTx.id }
        });

        if (purchaseError) {
          console.error('[vietqr-webhook] Purchase-credits error:', purchaseError);
        } else {
          console.log(`[vietqr-webhook] ✅ Successfully processed credits:`, purchaseResult);
        }
      }

      // Log the webhook verification
      await supabaseClient
        .from('vietqr_transaction_logs')
        .insert({
          transaction_id: matchedPendingTx.id,
          check_type: 'webhook',
          status: 'success',
          vietqr_response: payload,
          matched_bank_transaction: matchedTransaction,
          checked_by: 'webhook'
        });

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Transaction verified and credits added',
          transaction_id: matchedPendingTx.id
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      // Log failed match attempt
      console.log('❌ No matching pending transaction found for webhook');
      
      await supabaseClient
        .from('vietqr_transaction_logs')
        .insert({
          check_type: 'webhook',
          status: 'no_match',
          vietqr_response: payload,
          checked_by: 'webhook',
          error_message: 'No matching pending transaction found'
        });

      return new Response(
        JSON.stringify({ 
          success: false, 
          message: 'No matching pending transaction found'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

  } catch (error) {
    console.error('Error in vietqr-webhook:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
