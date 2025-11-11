import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const NOWPAYMENTS_API_KEY = Deno.env.get('NOWPAYMENTS_API_KEY');
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
    const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    // Determine preferred crypto network/currency from settings
    let payCurrency = 'usdttrc20';
    try {
      const { data: cryptoSetting } = await supabase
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
    } catch (e) {
      console.warn('Could not read crypto settings, using default pay currency:', payCurrency);
    }

    let minAmount = 20;
    let source = 'fallback';

    if (!NOWPAYMENTS_API_KEY) {
      console.warn('NOWPayments API key not configured, returning fallback min');
    } else {
      try {
        const minRes = await fetch(`https://api.nowpayments.io/v1/min-amount?currency_from=usd&currency_to=${payCurrency}`, {
          headers: { 'x-api-key': NOWPAYMENTS_API_KEY },
        });
        if (minRes.ok) {
          const minData = await minRes.json();
          const parsed = Number(minData?.min_amount);
          if (Number.isFinite(parsed) && parsed > 0) {
            minAmount = parsed;
            source = 'nowpayments';
          }
        } else {
          console.warn('NOWPayments min-amount error status:', minRes.status);
        }
      } catch (e) {
        console.warn('Error fetching NOWPayments min amount:', e);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        pay_currency: payCurrency,
        min_amount: minAmount,
        source,
        fetched_at: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('get-crypto-min error:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Failed to determine minimum amount' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});