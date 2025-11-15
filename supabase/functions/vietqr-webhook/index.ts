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
    // SECURITY: Verify webhook secret token
    const VIETQR_WEBHOOK_SECRET = Deno.env.get('VIETQR_WEBHOOK_SECRET');
    const authHeader = req.headers.get('Authorization');
    const urlParams = new URL(req.url).searchParams;
    const tokenParam = urlParams.get('token');

    // Check if secret is configured and verify it
    if (VIETQR_WEBHOOK_SECRET) {
      const providedToken = authHeader?.replace('Bearer ', '') || tokenParam;
      
      if (providedToken !== VIETQR_WEBHOOK_SECRET) {
        console.error('Invalid webhook secret');
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    } else {
      console.warn('⚠️ VIETQR_WEBHOOK_SECRET not configured - webhook is not secured!');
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

      // Process credit purchase
      if (matchedPendingTx.transaction_type === 'credit_purchase') {
        console.log('Processing credit purchase for transaction:', matchedPendingTx.id);
        
        const { data: creditPackage } = await supabaseClient
          .from('credit_packages')
          .select('credits, bonus_percentage')
          .eq('name', matchedPendingTx.subscription_plan)
          .single();

        if (creditPackage) {
          const baseCredits = creditPackage.credits;
          const bonusCredits = Math.floor(baseCredits * (creditPackage.bonus_percentage / 100));
          const totalCredits = baseCredits + bonusCredits;

          const { error: creditError } = await supabaseClient.rpc('add_credits', {
            _user_id: matchedPendingTx.user_id,
            _amount: totalCredits,
            _transaction_type: 'purchase',
            _description: `Mua gói ${matchedPendingTx.subscription_plan} (${baseCredits} + ${bonusCredits} bonus)`,
            _reference_id: matchedPendingTx.id
          });

          if (creditError) {
            console.error('Error adding credits:', creditError);
          } else {
            console.log(`✅ Successfully added ${totalCredits} credits to user ${matchedPendingTx.user_id}`);
            
            // Notify admins about the successful payment
            await supabaseClient.rpc('notify_admins', {
              _title: '💰 Thanh toán VietQR mới',
              _message: `User đã nạp ${totalCredits} credits (${matchedPendingTx.subscription_plan} - ${matchedPendingTx.amount.toLocaleString()} VND)`,
              _type: 'success',
              _reference_type: 'payment_transaction',
              _reference_id: matchedPendingTx.id
            });
          }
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
