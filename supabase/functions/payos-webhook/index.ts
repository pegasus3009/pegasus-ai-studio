import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const PAYOS_CHECKSUM_KEY = Deno.env.get('PAYOS_CHECKSUM_KEY');
    
    if (!PAYOS_CHECKSUM_KEY) {
      console.error('PAYOS_CHECKSUM_KEY not configured');
      return new Response(JSON.stringify({ error: 'Configuration error' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const webhookData = await req.json();
    console.log('PayOS webhook received:', JSON.stringify(webhookData, null, 2));

    // Verify webhook signature
    const receivedSignature = webhookData.signature;
    const data = webhookData.data;
    
    if (!data || !receivedSignature) {
      console.error('Missing data or signature');
      return new Response(JSON.stringify({ error: 'Invalid webhook data' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Generate expected signature
    const dataStr = `amount=${data.amount}&cancelUrl=${data.cancelUrl || ''}&description=${data.description}&orderCode=${data.orderCode}&returnUrl=${data.returnUrl || ''}`;
    const encoder = new TextEncoder();
    const dataToHash = encoder.encode(dataStr + PAYOS_CHECKSUM_KEY);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataToHash);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const expectedSignature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    if (receivedSignature !== expectedSignature) {
      console.error('Signature mismatch');
      console.error('Expected:', expectedSignature);
      console.error('Received:', receivedSignature);
      return new Response(JSON.stringify({ error: 'Invalid signature' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Initialize Supabase client with service role key for admin operations
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const orderCode = data.orderCode;
    const status = data.status; // PAID, CANCELLED, PENDING, etc.

    // Find transaction by order code
    const { data: transactions, error: findError } = await supabaseAdmin
      .from('payment_transactions')
      .select('*')
      .eq('bank_info->>payos_order_code', orderCode.toString());

    if (findError || !transactions || transactions.length === 0) {
      console.error('Transaction not found for order code:', orderCode);
      return new Response(JSON.stringify({ error: 'Transaction not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const transaction = transactions[0];
    console.log('Found transaction:', transaction.id);

    if (status === 'PAID' && transaction.status === 'pending') {
      console.log('Payment successful, processing credits...');

      // Get credit package details
      const { data: creditPackage } = await supabaseAdmin
        .from('credit_packages')
        .select('*')
        .eq('name', transaction.subscription_plan)
        .single();

      if (!creditPackage) {
        console.error('Credit package not found:', transaction.subscription_plan);
        return new Response(JSON.stringify({ error: 'Package not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Calculate total credits with bonus
      const baseCredits = creditPackage.credits;
      const bonusCredits = Math.floor(baseCredits * (creditPackage.bonus_percentage / 100));
      const totalCredits = baseCredits + bonusCredits;

      console.log(`Awarding ${totalCredits} credits (${baseCredits} + ${bonusCredits} bonus)`);

      // Add credits to user
      const { error: creditError } = await supabaseAdmin.rpc('add_credits', {
        _user_id: transaction.user_id,
        _amount: totalCredits,
        _transaction_type: 'credit_purchase',
        _description: `PayOS payment for ${transaction.subscription_plan} package`,
        _reference_id: transaction.id,
      });

      if (creditError) {
        console.error('Error adding credits:', creditError);
        return new Response(JSON.stringify({ error: 'Failed to add credits' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Update transaction status
      const { error: updateError } = await supabaseAdmin
        .from('payment_transactions')
        .update({
          status: 'completed',
          updated_at: new Date().toISOString(),
          bank_info: {
            ...transaction.bank_info,
            payos_status: status,
            completed_at: new Date().toISOString(),
          }
        })
        .eq('id', transaction.id);

      if (updateError) {
        console.error('Error updating transaction:', updateError);
      }

      console.log('Payment processed successfully');
      return new Response(
        JSON.stringify({ success: true, message: 'Payment processed' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } else if (status === 'CANCELLED') {
      console.log('Payment cancelled');
      
      const { error: updateError } = await supabaseAdmin
        .from('payment_transactions')
        .update({
          status: 'failed',
          updated_at: new Date().toISOString(),
          bank_info: {
            ...transaction.bank_info,
            payos_status: status,
          }
        })
        .eq('id', transaction.id);

      if (updateError) {
        console.error('Error updating transaction:', updateError);
      }

      return new Response(
        JSON.stringify({ success: true, message: 'Payment cancelled' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Webhook received' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in payos-webhook:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
