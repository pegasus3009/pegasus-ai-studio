import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey);

    // Get user from JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    console.log(`Initializing welcome credits for user: ${user.id}`);

    // IDEMPOTENCY CHECK: Check if welcome credits already granted via credit_transactions
    // This is more reliable than checking user_credits because add_credits uses upsert
    const { data: existingWelcome, error: welcomeCheckError } = await supabaseClient
      .from('credit_transactions')
      .select('id')
      .eq('user_id', user.id)
      .eq('transaction_type', 'welcome')
      .limit(1);

    if (welcomeCheckError) {
      console.error('Error checking welcome transactions:', welcomeCheckError);
      throw welcomeCheckError;
    }

    // If welcome transaction already exists, don't add again
    if (existingWelcome && existingWelcome.length > 0) {
      console.log('Welcome credits already granted - skipping (idempotency check passed)');
      return new Response(
        JSON.stringify({ message: 'Credits already initialized', alreadyGranted: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Double-check with user_credits table as backup
    const { data: existingCredits, error: checkError } = await supabaseClient
      .from('user_credits')
      .select('id, total_credits')
      .eq('user_id', user.id)
      .maybeSingle();

    if (checkError) {
      console.error('Error checking user credits:', checkError);
      throw checkError;
    }

    // If user already has credits record, check if it was from welcome
    if (existingCredits && existingCredits.total_credits > 0) {
      console.log('User already has credits - checking if welcome was granted');
      // Re-verify no welcome transaction exists (race condition protection)
      const { data: doubleCheck } = await supabaseClient
        .from('credit_transactions')
        .select('id')
        .eq('user_id', user.id)
        .eq('transaction_type', 'welcome')
        .limit(1);
      
      if (doubleCheck && doubleCheck.length > 0) {
        console.log('Welcome credits confirmed already granted');
        return new Response(
          JSON.stringify({ message: 'Credits already initialized' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Add welcome credits using the protected RPC function
    const { error: addError } = await supabaseClient.rpc('add_credits', {
      _user_id: user.id,
      _amount: 5,
      _transaction_type: 'welcome',
      _description: 'Welcome credits'
    });

    if (addError) {
      // Check if it's a duplicate error (another request beat us)
      if (addError.message?.includes('duplicate') || addError.code === '23505') {
        console.log('Welcome credits already added by another request');
        return new Response(
          JSON.stringify({ message: 'Credits already initialized' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      throw addError;
    }

    console.log('Welcome credits added successfully');

    return new Response(
      JSON.stringify({ success: true, credits: 5 }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );

  } catch (error) {
    console.error('Error initializing welcome credits:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    );
  }
});
