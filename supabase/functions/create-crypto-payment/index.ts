import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PaymentRequest {
  price_amount: number;
  price_currency: string;
  pay_currency?: string;
  order_id: string;
  order_description: string;
  ipn_callback_url: string;
  success_url: string;
  cancel_url: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    console.log('Auth header present:', !!authHeader);
    console.log('Auth header value:', authHeader ? authHeader.substring(0, 20) + '...' : 'none');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.error('Invalid or missing Authorization header');
      return new Response(
        JSON.stringify({ 
          error: 'Unauthorized', 
          details: 'Auth session missing!' 
        }),
        { 
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    console.log('Attempting to get user from token...');
    const token = authHeader.replace(/^Bearer\s+/i, '');
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);
    
    console.log('User lookup result:', { 
      userId: user?.id, 
      email: user?.email,
      error: userError?.message 
    });
    
    if (userError || !user) {
      console.error('Failed to authenticate user:', userError);
      return new Response(
        JSON.stringify({ 
          error: 'Unauthorized', 
          details: userError?.message || 'Auth session missing!' 
        }),
        { 
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    let requestBody;
    try {
      const contentType = req.headers.get('content-type');
      console.log('Content-Type:', contentType);
      
      const bodyText = await req.text();
      console.log('Raw body:', bodyText);
      
      requestBody = JSON.parse(bodyText);
      console.log('Parsed body:', requestBody);
    } catch (parseError) {
      console.error('Failed to parse request body:', parseError);
      return new Response(
        JSON.stringify({ 
          error: 'Invalid request body',
          details: parseError instanceof Error ? parseError.message : 'Unknown error'
        }),
        { 
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    const { plan, amountUSD } = requestBody;

    const NOWPAYMENTS_API_KEY = Deno.env.get('NOWPAYMENTS_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');

    if (!NOWPAYMENTS_API_KEY) {
      throw new Error('NOWPayments API key not configured');
    }

    // Determine preferred crypto network/currency from settings
    let payCurrency = 'usdttrc20';
    try {
      const { data: cryptoSetting } = await supabaseClient
        .from('payment_settings')
        .select('bank_details')
        .eq('payment_method', 'crypto')
        .eq('is_enabled', true)
        .single();
      const net = (cryptoSetting as any)?.bank_details?.network?.toLowerCase?.();
      if (net) {
        if (net.includes('bsc') || net.includes('bep20')) payCurrency = 'usdtbsc';
        else if (net.includes('erc')) payCurrency = 'usdterc20';
        else if (net.includes('trc')) payCurrency = 'usdttrc20';
      }
      console.log('Selected pay currency based on network:', payCurrency);
    } catch (e) {
      console.warn('Could not read crypto settings, using default pay currency:', payCurrency);
    }

    // Check NOWPayments minimum amount dynamically for the selected pay currency
    try {
      const minRes = await fetch(`https://api.nowpayments.io/v1/min-amount?currency_from=usd&currency_to=${payCurrency}`, {
        headers: { 'x-api-key': NOWPAYMENTS_API_KEY },
      });
      if (minRes.ok) {
        const minData = await minRes.json();
        const minAmount = Number(minData?.min_amount);
        console.log('NOWPayments min amount (USD ->', payCurrency, '):', minAmount);
        if (Number(amountUSD) < minAmount) {
          return new Response(
            JSON.stringify({ error: `Payment amount is below minimum. Minimum is $${minAmount} USD for crypto payments.` }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      } else {
        console.warn('Failed to fetch NOWPayments min amount. Proceeding without dynamic check.');
      }
    } catch (e) {
      console.warn('Error checking NOWPayments min amount:', e);
    }

    // Create transaction record first
    const { data: transaction, error: txError } = await supabaseClient
      .from('payment_transactions')
      .insert({
        user_id: user.id,
        payment_method: 'crypto',
        transaction_type: 'subscription',
        subscription_plan: plan,
        amount: amountUSD,
        currency: 'USD',
        status: 'pending',
      })
      .select()
      .single();

    if (txError) {
      console.error('Transaction creation error:', txError);
      throw new Error('Failed to create transaction record');
    }

    console.log('Transaction created:', transaction.id);

    // Create payment with NOWPayments
    const paymentData: PaymentRequest = {
      price_amount: amountUSD,
      price_currency: 'usd',
      pay_currency: payCurrency,
      order_id: transaction.id,
      order_description: `${plan.toUpperCase()} Plan Subscription`,
      ipn_callback_url: `${SUPABASE_URL}/functions/v1/crypto-webhook`,
      success_url: `${req.headers.get('origin')}/premium?payment=success`,
      cancel_url: `${req.headers.get('origin')}/premium?payment=cancelled`,
    };

console.log('Creating NOWPayments invoice:', paymentData);

const nowPaymentsResponse = await fetch('https://api.nowpayments.io/v1/invoice', {
  method: 'POST',
  headers: {
    'x-api-key': NOWPAYMENTS_API_KEY,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(paymentData),
});

    if (!nowPaymentsResponse.ok) {
      const errorText = await nowPaymentsResponse.text();
      console.error('NOWPayments API error:', errorText);
      
      // Parse error to provide user-friendly message
      let errorMessage = 'Payment creation failed';
      try {
        const errorData = JSON.parse(errorText);
        if (errorData.code === 'AMOUNT_MINIMAL_ERROR') {
          errorMessage = 'Payment amount is below minimum. Crypto payments require at least $5 USD. Please choose a larger package or use another payment method.';
        } else {
          errorMessage = errorData.message || errorMessage;
        }
      } catch (e) {
        errorMessage = errorText;
      }
      
      throw new Error(errorMessage);
    }

const invoiceResponse = await nowPaymentsResponse.json();
console.log('NOWPayments invoice response:', invoiceResponse);

// Update transaction with invoice details
await supabaseClient
  .from('payment_transactions')
  .update({
    bank_info: {
      invoice_id: invoiceResponse.id,
      invoice_url: invoiceResponse.invoice_url,
      order_id: invoiceResponse.order_id,
      order_description: invoiceResponse.order_description,
      price_amount: invoiceResponse.price_amount,
      price_currency: invoiceResponse.price_currency,
      pay_currency: invoiceResponse.pay_currency || payCurrency,
      created_at: invoiceResponse.created_at,
    }
  })
  .eq('id', transaction.id);

// Invoice API always returns invoice_url
if (!invoiceResponse.invoice_url) {
  console.error('No invoice_url in response:', invoiceResponse);
  throw new Error('Failed to get payment URL from NOWPayments');
}

return new Response(
  JSON.stringify({
    success: true,
    payment_url: invoiceResponse.invoice_url,
    invoice_id: invoiceResponse.id,
    transaction_id: transaction.id,
  }),
  { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
);
  } catch (error) {
    console.error('Error in create-crypto-payment:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
