import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify the request is authorized (check for service role key or cron secret)
    const authHeader = req.headers.get('Authorization');
    const CRON_SECRET = Deno.env.get('CRON_SECRET');
    
    // Check if request is from Supabase service role or has valid cron secret
    const isAuthorized = 
      authHeader?.includes(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '') ||
      authHeader === `Bearer ${CRON_SECRET}`;
    
    if (!isAuthorized) {
      console.error('Unauthorized access attempt');
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }), 
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Create Supabase client with service role key
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    console.log('🎁 Starting daily premium credits grant...');

    // Call the database function to grant daily credits
    const { data, error } = await supabaseClient.rpc('grant_daily_premium_credits');

    if (error) {
      console.error('Error granting daily credits:', error);
      return new Response(
        JSON.stringify({ 
          error: 'Failed to grant daily credits',
          details: error.message 
        }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log('✅ Daily premium credits granted successfully');

    return new Response(
      JSON.stringify({ 
        success: true,
        message: 'Daily premium credits granted successfully',
        timestamp: new Date().toISOString()
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );
  } catch (error: any) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        message: error?.message 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    );
  }
});
