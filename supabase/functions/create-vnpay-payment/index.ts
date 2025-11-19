import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { transactionId, amount, packageName, returnUrl } = await req.json();

    if (!transactionId || !amount || !returnUrl) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get VNPay configuration from system_settings
    const { data: configData, error: configError } = await supabaseClient
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'vnpay_config')
      .maybeSingle();

    if (configError || !configData) {
      console.error('VNPay config not found:', configError);
      return new Response(JSON.stringify({ error: 'VNPay not configured in system settings' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const vnpayConfig = configData.setting_value as any;
    const environment = vnpayConfig.environment || 'sandbox';
    
    // Decrypt credentials using service role (internal system operation)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    
    const { data: decryptedData, error: decryptError } = await supabaseAdmin.functions.invoke(
      'decrypt-vnpay-credentials',
      {
        body: {
          encrypted_tmn_code: vnpayConfig.encrypted_tmn_code,
          encrypted_hash_secret: vnpayConfig.encrypted_hash_secret,
        },
      }
    );

    if (decryptError || !decryptedData) {
      console.error('Failed to decrypt VNPay credentials:', decryptError);
      return new Response(JSON.stringify({ error: 'Failed to decrypt VNPay credentials' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const VNPAY_TMN_CODE = decryptedData.tmnCode;
    const VNPAY_HASH_SECRET = decryptedData.hashSecret;
    
    // Select URL based on environment
    const VNPAY_URL = environment === 'production' 
      ? 'https://vnpayment.vn/paymentv2/vpcpay.html'
      : 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';

    console.log('VNPay Environment:', environment);
    console.log('VNPay URL:', VNPAY_URL);
    console.log('TMN Code length:', VNPAY_TMN_CODE?.length);

    if (!VNPAY_TMN_CODE || !VNPAY_HASH_SECRET) {
      return new Response(JSON.stringify({ error: 'VNPay credentials not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const currentUrl = new URL(req.url);
    const baseUrl = `${currentUrl.protocol}//${currentUrl.host}`;
    
    // Create VNPay parameters
    const createDate = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14);
    const orderId = transactionId.replace(/-/g, '').substring(0, 20);
    
    const vnpParams: Record<string, string> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: VNPAY_TMN_CODE,
      vnp_Amount: (Math.round(amount) * 100).toString(), // VNPay requires amount in VND * 100
      vnp_CreateDate: createDate,
      vnp_CurrCode: 'VND',
      vnp_IpAddr: req.headers.get('x-forwarded-for') || '127.0.0.1',
      vnp_Locale: 'vn',
      vnp_OrderInfo: `${packageName} - ${transactionId.substring(0, 8)}`,
      vnp_OrderType: 'other',
      vnp_ReturnUrl: returnUrl, // Use frontend's return URL (supports custom domains)
      vnp_TxnRef: orderId,
      vnp_ExpireDate: new Date(Date.now() + 30 * 60 * 1000).toISOString().replace(/[-:T.]/g, '').slice(0, 14), // 30 minutes
    };

    console.log('Creating VNPay payment:', { 
      orderId, 
      amount, 
      packageName,
      environment,
      tmnCodePrefix: VNPAY_TMN_CODE.substring(0, 4) + '****'
    });

    // Sort parameters and create query string for signature
    const sortedParams = Object.keys(vnpParams).sort();
    const signData = sortedParams
      .map(key => `${key}=${encodeURIComponent(vnpParams[key])}`)
      .join('&');

    // Create HMAC SHA512 signature using Web Crypto API
    const encoder = new TextEncoder();
    const keyData = encoder.encode(VNPAY_HASH_SECRET);
    const messageData = encoder.encode(signData);
    
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-512' },
      false,
      ['sign']
    );
    
    const signature = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
    const signed = Array.from(new Uint8Array(signature))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    // Add signature to params
    vnpParams.vnp_SecureHash = signed;

    // Create payment URL
    const paymentUrl = `${VNPAY_URL}?${Object.keys(vnpParams)
      .map(key => `${key}=${encodeURIComponent(vnpParams[key])}`)
      .join('&')}`;

    // Update transaction with VNPay order ID
    const { error: updateError } = await supabaseClient
      .from('payment_transactions')
      .update({
        bank_info: {
          vnpay_order_id: orderId,
          vnpay_txn_ref: orderId,
          created_at: new Date().toISOString(),
        }
      })
      .eq('id', transactionId);

    if (updateError) {
      console.error('Error updating transaction:', updateError);
    }

    console.log('VNPay payment URL created successfully');
    console.log('Signature (first 20 chars):', signed.substring(0, 20) + '...');

    return new Response(
      JSON.stringify({
        success: true,
        paymentUrl,
        orderId,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error: any) {
    console.error('Error in create-vnpay-payment:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Internal server error',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
