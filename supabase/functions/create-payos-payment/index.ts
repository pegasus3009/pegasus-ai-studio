import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.22.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, origin',
};

// Input validation schema
const paymentRequestSchema = z.object({
  transactionId: z.string().uuid("Invalid transaction ID format"),
  amount: z.number().int().positive().min(1000, "Amount must be at least 1,000 VND").max(100000000, "Amount cannot exceed 100,000,000 VND"),
  packageName: z.string().trim().min(1).max(100, "Package name must be 1-100 characters").optional(),
  frontendUrl: z.string().url().optional().nullable(),
});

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

    // Validate input using zod schema
    const rawInput = await req.json();
    const validationResult = paymentRequestSchema.safeParse(rawInput);
    
    if (!validationResult.success) {
      console.error('Input validation failed:', validationResult.error.errors);
      return new Response(JSON.stringify({ 
        error: 'Invalid input',
        details: validationResult.error.errors.map(e => e.message)
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { transactionId, amount, packageName, frontendUrl } = validationResult.data;

    const PAYOS_CLIENT_ID = Deno.env.get('PAYOS_CLIENT_ID');
    const PAYOS_API_KEY = Deno.env.get('PAYOS_API_KEY');
    const PAYOS_CHECKSUM_KEY = Deno.env.get('PAYOS_CHECKSUM_KEY');
    const PAYOS_PARTNER_CODE = Deno.env.get('PAYOS_PARTNER_CODE') || 'PEGA';

    if (!PAYOS_CLIENT_ID || !PAYOS_API_KEY || !PAYOS_CHECKSUM_KEY) {
      console.error('PayOS not configured - missing secrets');
      return new Response(JSON.stringify({ 
        error: 'PayOS not configured',
        useStaticQR: true,
        message: 'PayOS chưa được cấu hình. Vui lòng sử dụng VietQR.'
      }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Use frontend URL from request or fallback to origin header
    const origin = req.headers.get('origin') || frontendUrl || 'https://pegasusvn.com';
    const baseUrl = origin.replace(/\/$/, ''); // Remove trailing slash
    
    console.log('Using frontend URL for callbacks:', baseUrl);

    // Create unique order code from transaction ID (use timestamp + random for uniqueness)
    const timestamp = Date.now();
    const randomPart = Math.floor(Math.random() * 1000);
    const orderCode = parseInt(`${timestamp}${randomPart}`.slice(-10));
    
    const payosRequest: PayOSRequest = {
      orderCode,
      amount: Math.round(amount),
      description: `${packageName || 'Credit'} - ${transactionId.substring(0, 8)}`.substring(0, 25), // PayOS limits description to 25 chars
      returnUrl: `${baseUrl}/payment-status?status=success&transactionId=${transactionId}`,
      cancelUrl: `${baseUrl}/payment-status?status=cancel&transactionId=${transactionId}`,
    };

    console.log('Creating PayOS payment:', {
      orderCode: payosRequest.orderCode,
      amount: payosRequest.amount,
      description: payosRequest.description,
      returnUrl: payosRequest.returnUrl,
      cancelUrl: payosRequest.cancelUrl,
    });

    // Generate checksum (signature) for PayOS - must be in alphabetical order
    const dataStr = `amount=${payosRequest.amount}&cancelUrl=${payosRequest.cancelUrl}&description=${payosRequest.description}&orderCode=${payosRequest.orderCode}&returnUrl=${payosRequest.returnUrl}`;
    
    const encoder = new TextEncoder();
    const keyData = encoder.encode(PAYOS_CHECKSUM_KEY);
    const messageData = encoder.encode(dataStr);
    
    // Use HMAC-SHA256 for signature
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    
    const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, messageData);
    const signature = Array.from(new Uint8Array(signatureBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    console.log('Generated signature for data:', dataStr.substring(0, 100) + '...');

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

    const payosData = await payosResponse.json();
    console.log('PayOS API response:', {
      status: payosResponse.status,
      code: payosData.code,
      desc: payosData.desc,
      hasData: !!payosData.data,
    });

    if (!payosResponse.ok) {
      console.error('PayOS API HTTP error:', payosResponse.status);
      return new Response(
        JSON.stringify({ 
          success: false,
          useStaticQR: true,
          paymentUrl: null,
          message: 'PayOS API không phản hồi. Vui lòng sử dụng VietQR.',
          payosError: {
            status: payosResponse.status,
            details: payosData
          }
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check PayOS error codes
    if (payosData.code && payosData.code !== "00") {
      console.error('PayOS returned error:', payosData.code, payosData.desc);
      
      let userMessage = 'PayOS tạm thời không khả dụng. Vui lòng sử dụng VietQR.';
      
      // Specific error messages based on PayOS error codes
      switch (payosData.code) {
        case "214":
          userMessage = 'Cổng thanh toán PayOS chưa được kích hoạt. Vui lòng sử dụng VietQR.';
          break;
        case "401":
        case "403":
          userMessage = 'Lỗi xác thực PayOS. Admin cần kiểm tra lại API credentials.';
          break;
        case "400":
          userMessage = 'Dữ liệu thanh toán không hợp lệ. Vui lòng thử lại hoặc sử dụng VietQR.';
          break;
        case "500":
          userMessage = 'Máy chủ PayOS đang bảo trì. Vui lòng sử dụng VietQR.';
          break;
      }
      
      return new Response(
        JSON.stringify({ 
          success: false,
          useStaticQR: true,
          paymentUrl: null,
          message: userMessage,
          payosError: {
            code: payosData.code,
            description: payosData.desc
          }
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const paymentUrl = payosData.data?.checkoutUrl || payosData.data?.paymentLinkId;
    const qrCode = payosData.data?.qrCode;

    if (!paymentUrl) {
      console.error('No payment URL in PayOS response');
      return new Response(
        JSON.stringify({ 
          success: false,
          useStaticQR: true,
          paymentUrl: null,
          message: 'PayOS không trả về link thanh toán. Vui lòng sử dụng VietQR.'
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Update transaction with PayOS payment info
    const { error: updateError } = await supabaseClient
      .from('payment_transactions')
      .update({
        bank_info: {
          payos_order_code: orderCode,
          payos_payment_url: paymentUrl,
          payos_qr_code: qrCode,
        }
      })
      .eq('id', transactionId);

    if (updateError) {
      console.error('Error updating transaction:', updateError);
    }

    console.log('PayOS payment created successfully:', { orderCode, paymentUrl: paymentUrl.substring(0, 50) + '...' });

    return new Response(
      JSON.stringify({ 
        success: true,
        paymentUrl,
        qrCode,
        orderCode,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in create-payos-payment:', error);
    return new Response(
      JSON.stringify({ 
        success: false,
        useStaticQR: true,
        paymentUrl: null,
        message: 'Lỗi hệ thống. Vui lòng sử dụng VietQR.',
        error: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
