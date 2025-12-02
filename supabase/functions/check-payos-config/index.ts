import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const PAYOS_CLIENT_ID = Deno.env.get('PAYOS_CLIENT_ID');
    const PAYOS_API_KEY = Deno.env.get('PAYOS_API_KEY');
    const PAYOS_CHECKSUM_KEY = Deno.env.get('PAYOS_CHECKSUM_KEY');
    const PAYOS_PARTNER_CODE = Deno.env.get('PAYOS_PARTNER_CODE');

    const isConfigured = !!(PAYOS_CLIENT_ID && PAYOS_API_KEY && PAYOS_CHECKSUM_KEY);

    // Check if this is a test request
    const url = new URL(req.url);
    const isTestRequest = url.searchParams.get('test') === 'true';

    if (isTestRequest && isConfigured) {
      console.log('Testing PayOS connection...');
      
      // Test by getting payment link info with a dummy order code
      // This will return an error but we can check if the credentials are valid
      try {
        const testOrderCode = '0'; // Use 0 to test - will return "not found" if credentials valid
        
        const response = await fetch(`https://api-merchant.payos.vn/v2/payment-requests/${testOrderCode}`, {
          method: 'GET',
          headers: {
            'x-client-id': PAYOS_CLIENT_ID,
            'x-api-key': PAYOS_API_KEY,
            'Content-Type': 'application/json',
          },
        });

        const result = await response.json();
        console.log('PayOS test response:', JSON.stringify(result));

        // PayOS returns different codes:
        // - "00" = Success
        // - "101" = Invalid client id or api key
        // - "117" = Order not found (this means credentials are valid!)
        // - "214" = Payment gateway not exist or suspended
        
        const payosCode = result.code || '';
        
        // If we get "117" (order not found), credentials are valid
        // If we get "00" with data, also valid
        // "101" means invalid credentials
        // "214" means gateway suspended
        
        let connectionStatus = 'unknown';
        let statusMessage = '';
        let isActive = false;

        if (payosCode === '117' || payosCode === '00') {
          connectionStatus = 'active';
          statusMessage = 'Kết nối PayOS thành công! Credentials hợp lệ.';
          isActive = true;
        } else if (payosCode === '101') {
          connectionStatus = 'invalid_credentials';
          statusMessage = 'Client ID hoặc API Key không hợp lệ. Vui lòng kiểm tra lại.';
        } else if (payosCode === '214') {
          connectionStatus = 'inactive';
          statusMessage = 'Cổng thanh toán chưa được kích hoạt hoặc đã tạm dừng. Vui lòng đăng nhập vào dashboard PayOS để kích hoạt.';
        } else {
          connectionStatus = 'error';
          statusMessage = result.desc || 'Lỗi không xác định từ PayOS';
        }

        return new Response(
          JSON.stringify({
            isConfigured: true,
            isActive,
            connectionStatus,
            statusMessage,
            testResult: {
              httpStatus: response.status,
              payosCode,
              payosDesc: result.desc || '',
            },
            secrets: {
              client_id: true,
              api_key: true,
              checksum_key: true,
              partner_code: !!PAYOS_PARTNER_CODE
            }
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      } catch (testError) {
        console.error('PayOS test error:', testError);
        return new Response(
          JSON.stringify({
            isConfigured: true,
            isActive: false,
            connectionStatus: 'network_error',
            statusMessage: 'Không thể kết nối đến PayOS API. Kiểm tra lại kết nối mạng.',
            testResult: {
              error: testError instanceof Error ? testError.message : 'Unknown error'
            },
            secrets: {
              client_id: true,
              api_key: true,
              checksum_key: true,
              partner_code: !!PAYOS_PARTNER_CODE
            }
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    }

    // Default response - just check if configured
    return new Response(
      JSON.stringify({ 
        isConfigured,
        secrets: {
          client_id: !!PAYOS_CLIENT_ID,
          api_key: !!PAYOS_API_KEY,
          checksum_key: !!PAYOS_CHECKSUM_KEY,
          partner_code: !!PAYOS_PARTNER_CODE
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error checking PayOS config:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
