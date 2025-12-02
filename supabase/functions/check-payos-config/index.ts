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
