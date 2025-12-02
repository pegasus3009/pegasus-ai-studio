import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface PayOSRequest {
  orderCode: number;
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
}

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

    const { transactionId, amount, packageName } = await req.json();

    if (!transactionId || !amount) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const PAYOS_CLIENT_ID = Deno.env.get('PAYOS_CLIENT_ID');
    const PAYOS_API_KEY = Deno.env.get('PAYOS_API_KEY');
    const PAYOS_CHECKSUM_KEY = Deno.env.get('PAYOS_CHECKSUM_KEY');
    const PAYOS_PARTNER_CODE = Deno.env.get('PAYOS_PARTNER_CODE') || 'PEGA';

    if (!PAYOS_CLIENT_ID || !PAYOS_API_KEY || !PAYOS_CHECKSUM_KEY) {
      return new Response(JSON.stringify({ error: 'PayOS not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Create unique order code from transaction ID
    const orderCode = parseInt(transactionId.replace(/-/g, '').substring(0, 10), 16);
    
    const currentUrl = new URL(req.url);
    const baseUrl = `${currentUrl.protocol}//${currentUrl.host}`;
    
    const payosRequest: PayOSRequest = {
      orderCode,
      amount: Math.round(amount),
      description: `${packageName} - Transaction ${transactionId.substring(0, 8)}`,
      returnUrl: `${baseUrl}/payment-history?status=success`,
      cancelUrl: `${baseUrl}/premium?status=cancel`,
    };

    console.log('Creating PayOS payment:', payosRequest);

    // Generate checksum (signature) for PayOS
    const dataStr = `amount=${payosRequest.amount}&cancelUrl=${payosRequest.cancelUrl}&description=${payosRequest.description}&orderCode=${payosRequest.orderCode}&returnUrl=${payosRequest.returnUrl}`;
    
    const encoder = new TextEncoder();
    const data = encoder.encode(dataStr + PAYOS_CHECKSUM_KEY);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    // Call PayOS API
    const payosResponse = await fetch('https://api-merchant.payos.vn/v2/payment-requests', {
      method: 'POST',
      headers: {
        'x-client-id': PAYOS_CLIENT_ID,
        'x-api-key': PAYOS_API_KEY,
        'x-partner-code': PAYOS_PARTNER_CODE,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...payosRequest,
        signature,
      }),
    });

    if (!payosResponse.ok) {
      const errorText = await payosResponse.text();
      console.error('PayOS API error:', payosResponse.status, errorText);
      // Return 200 with useStaticQR flag instead of error
      return new Response(
        JSON.stringify({ 
          success: false,
          useStaticQR: true,
          paymentUrl: null,
          message: 'Using static QR code - PayOS API error',
          payosError: {
            status: payosResponse.status,
            details: errorText
          }
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const payosData = await payosResponse.json();
    console.log('PayOS response:', payosData);

    // Check if PayOS returned an error (e.g., code: "214")
    if (payosData.code && payosData.code !== "00") {
      console.error('PayOS returned error code:', payosData.code, payosData.desc);
      
      // Return 200 status with useStaticQR flag so frontend can handle gracefully
      return new Response(
        JSON.stringify({ 
          success: false,
          useStaticQR: true,
          paymentUrl: null,
          message: 'Using static QR code - PayOS gateway unavailable',
          payosError: {
            code: payosData.code,
            description: payosData.desc
          }
        }),
        {
          status: 200, // Return 200 so frontend gets the data
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const paymentUrl = payosData.data?.checkoutUrl || payosData.data?.paymentLinkId;

    if (!paymentUrl) {
      // Return 200 status with useStaticQR flag
      return new Response(
        JSON.stringify({ 
          success: false,
          useStaticQR: true,
          paymentUrl: null,
          message: 'Using static QR code - No payment URL from PayOS'
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Update transaction with PayOS payment URL
    const { error: updateError } = await supabaseClient
      .from('payment_transactions')
      .update({
        bank_info: {
          payos_order_code: orderCode,
          payos_payment_url: paymentUrl,
        }
      })
      .eq('id', transactionId);

    if (updateError) {
      console.error('Error updating transaction:', updateError);
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        paymentUrl,
        orderCode,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in create-payos-payment:', error);
    // Return 200 with useStaticQR flag for graceful fallback
    return new Response(
      JSON.stringify({ 
        success: false,
        useStaticQR: true,
        paymentUrl: null,
        message: 'Using static QR code - Unexpected error',
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
