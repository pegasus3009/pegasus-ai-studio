import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-nowpayments-sig',
};

async function verifySignature(body: string, signature: string, secret: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  
  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(body)
  );
  
  const hashArray = Array.from(new Uint8Array(signatureBuffer));
  const calculatedSignature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  return calculatedSignature === signature;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const IPN_SECRET = Deno.env.get('NOWPAYMENTS_IPN_SECRET');
    
    if (!IPN_SECRET) {
      console.error('IPN Secret not configured');
      return new Response('IPN Secret not configured', { status: 500 });
    }

    // Verify webhook signature
    const receivedSignature = req.headers.get('x-nowpayments-sig');
    const body = await req.text();
    
    if (!receivedSignature || !await verifySignature(body, receivedSignature, IPN_SECRET)) {
      console.error('Invalid webhook signature');
      return new Response('Invalid signature', { status: 403 });
    }

    const payload = JSON.parse(body);
    console.log('Webhook received:', payload);

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { order_id, payment_status, payment_id, actually_paid } = payload;

    // Find transaction by order_id (which is our transaction ID)
    const { data: transaction, error: txError } = await supabaseClient
      .from('payment_transactions')
      .select('*')
      .eq('id', order_id)
      .single();

    if (txError || !transaction) {
      console.error('Transaction not found:', order_id);
      return new Response('Transaction not found', { status: 404 });
    }

    console.log('Found transaction:', transaction);

    // Update transaction based on payment status
    if (payment_status === 'finished' || payment_status === 'confirmed') {
      // Payment successful
      const { error: updateError } = await supabaseClient
        .from('payment_transactions')
        .update({
          status: 'completed',
          bank_info: {
            ...transaction.bank_info,
            payment_id,
            payment_status,
            actually_paid,
            completed_at: new Date().toISOString(),
          }
        })
        .eq('id', transaction.id);

      if (updateError) {
        console.error('Failed to update transaction:', updateError);
        throw updateError;
      }

      // Check transaction type
      if (transaction.transaction_type === 'credit_purchase') {
        // Add credits via purchase-credits function
        await supabaseClient.functions.invoke('purchase-credits', {
          body: { transactionId: transaction.id }
        });
      } else {
        // Legacy subscription upgrade
        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + 1);

        await supabaseClient
          .from('subscriptions')
          .update({
            plan: transaction.subscription_plan,
            status: 'active',
            current_period_start: new Date().toISOString(),
            current_period_end: endDate.toISOString(),
          })
          .eq('user_id', transaction.user_id);
      }

      console.log(`Successfully processed payment for user ${transaction.user_id}`);

    } else if (payment_status === 'failed' || payment_status === 'expired') {
      // Payment failed
      await supabaseClient
        .from('payment_transactions')
        .update({
          status: 'rejected',
          admin_note: `Payment ${payment_status}`,
          bank_info: {
            ...transaction.bank_info,
            payment_id,
            payment_status,
          }
        })
        .eq('id', transaction.id);

      console.log(`Payment ${payment_status} for transaction ${transaction.id}`);
    } else {
      // Update with current status (pending, waiting, etc)
      await supabaseClient
        .from('payment_transactions')
        .update({
          bank_info: {
            ...transaction.bank_info,
            payment_id,
            payment_status,
          }
        })
        .eq('id', transaction.id);

      console.log(`Payment status updated to ${payment_status} for transaction ${transaction.id}`);
    }

    return new Response('OK', { status: 200, headers: corsHeaders });
  } catch (error) {
    console.error('Error in crypto-webhook:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
