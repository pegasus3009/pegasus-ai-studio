import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.22.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const purchaseRequestSchema = z.object({
  transactionId: z.string().uuid("Invalid transaction ID format"),
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Validate input using zod schema
    const rawInput = await req.json();
    const validationResult = purchaseRequestSchema.safeParse(rawInput);
    
    if (!validationResult.success) {
      console.error('Input validation failed:', validationResult.error.errors);
      throw new Error(`Invalid input: ${validationResult.error.errors.map(e => e.message).join(', ')}`);
    }

    const { transactionId } = validationResult.data;

    console.log(`[purchase-credits] Processing transaction: ${transactionId}`);

    // Get transaction details
    const { data: transaction, error: txError } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('id', transactionId)
      .single();

    if (txError) {
      console.error('[purchase-credits] Transaction fetch error:', txError);
      throw txError;
    }

    // Check if already processed (IDEMPOTENCY CHECK)
    if (transaction.processed_at) {
      console.log(`[purchase-credits] Transaction already processed at ${transaction.processed_at}`);
      return new Response(
        JSON.stringify({ 
          success: true,
          message: 'Transaction already processed',
          creditsAdded: transaction.credits_added,
          processedAt: transaction.processed_at
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200 
        }
      );
    }

    if (transaction.status !== 'completed') {
      throw new Error(`Transaction status is ${transaction.status}, not completed`);
    }

    // Get credit package details
    const { data: creditPackage, error: pkgError } = await supabase
      .from('credit_packages')
      .select('credits, bonus_percentage')
      .eq('name', transaction.subscription_plan)
      .single();

    if (pkgError) {
      console.error('[purchase-credits] Package fetch error:', pkgError);
      throw pkgError;
    }

    // Calculate total credits with bonus
    const baseCredits = creditPackage.credits;
    const bonusCredits = Math.floor(baseCredits * (creditPackage.bonus_percentage / 100));
    const totalCredits = baseCredits + bonusCredits;

    console.log(`[purchase-credits] Adding ${totalCredits} credits (${baseCredits} + ${bonusCredits} bonus)`);

    // IDEMPOTENT PROCESSING with database-level locking
    const { data: processResult, error: processError } = await supabase.rpc('process_payment_transaction', {
      _transaction_id: transactionId,
      _credits_to_add: totalCredits
    });

    if (processError) {
      console.error('[purchase-credits] Process error:', processError);
      throw processError;
    }

    if (!processResult.success) {
      console.warn('[purchase-credits] Process failed:', processResult.error);
      return new Response(
        JSON.stringify({ 
          success: false,
          error: processResult.error,
          details: processResult
        }),
        { 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400 
        }
      );
    }

    console.log(`[purchase-credits] Successfully added ${totalCredits} credits to user ${transaction.user_id}`);

    // Notify admins about successful payment
    await supabase.rpc('notify_admins', {
      _title: '💰 Thanh toán mới',
      _message: `User đã nạp ${totalCredits} credits (${transaction.subscription_plan} - ${transaction.currency === 'VND' ? transaction.amount.toLocaleString() + ' VND' : '$' + transaction.amount})`,
      _type: 'success',
      _reference_type: 'payment_transaction',
      _reference_id: transactionId
    });

    return new Response(
      JSON.stringify({ 
        success: true, 
        creditsAdded: totalCredits,
        baseCredits,
        bonusCredits,
        userId: transaction.user_id
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('[purchase-credits] Fatal error:', error);
    return new Response(
      JSON.stringify({ 
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400 
      }
    );
  }
});
