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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { transactionId } = await req.json();

    if (!transactionId) {
      throw new Error('Transaction ID is required');
    }

    // Get transaction details
    const { data: transaction, error: txError } = await supabase
      .from('payment_transactions')
      .select('*, credit_packages(credits)')
      .eq('id', transactionId)
      .single();

    if (txError) throw txError;

    if (transaction.status !== 'completed') {
      throw new Error('Transaction is not completed yet');
    }

    // Get credit package details
    const { data: creditPackage, error: pkgError } = await supabase
      .from('credit_packages')
      .select('credits, bonus_percentage')
      .eq('name', transaction.subscription_plan)
      .single();

    if (pkgError) throw pkgError;

    // Calculate total credits with bonus
    const baseCredits = creditPackage.credits;
    const bonusCredits = Math.floor(baseCredits * (creditPackage.bonus_percentage / 100));
    const totalCredits = baseCredits + bonusCredits;

    // Add credits to user
    const { error: creditError } = await supabase.rpc('add_credits', {
      _user_id: transaction.user_id,
      _amount: totalCredits,
      _transaction_type: 'purchase',
      _description: `Purchased ${transaction.subscription_plan} package (${baseCredits} credits + ${bonusCredits} bonus)`,
      _reference_id: transactionId
    });

    if (creditError) throw creditError;

    console.log(`Successfully added ${totalCredits} credits to user ${transaction.user_id}`);

    // Notify admins about the successful payment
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
        bonusCredits
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (error) {
    console.error('Error in purchase-credits:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400 
      }
    );
  }
});
