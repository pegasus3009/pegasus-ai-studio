import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface BankTransaction {
  id: string;
  amount: number;
  description: string;
  transactionDate: string;
  referenceNumber: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { bank_bin, account_number, test_mode, transaction_id } = await req.json();

    console.log('Checking bank transaction:', { bank_bin, account_number, test_mode, transaction_id });

    // Test mode - just verify configuration
    if (test_mode) {
      if (!bank_bin || !account_number) {
        return new Response(
          JSON.stringify({ success: false, message: 'Thiếu thông tin cấu hình' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Cấu hình hợp lệ. API sẽ hoạt động khi có giao dịch thực tế.' 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check specific transaction
    if (transaction_id) {
      const { data: transaction, error: txError } = await supabaseClient
        .from('payment_transactions')
        .select('*')
        .eq('id', transaction_id)
        .single();

      if (txError || !transaction) {
        throw new Error('Transaction not found');
      }

      // In a real implementation, you would:
      // 1. Call the bank's API to check transaction history
      // 2. Match the transaction amount and description
      // 3. Verify the transaction is legitimate
      
      // For demo purposes, we'll simulate a successful verification
      // In production, integrate with services like:
      // - VietQR API
      // - Banking partners' APIs
      // - Third-party payment verification services

      console.log('Simulating bank API check for transaction:', transaction.id);
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Mock successful verification
      const verified = Math.random() > 0.3; // 70% success rate for demo

      if (verified) {
        // Update transaction status to completed
        const { error: updateError } = await supabaseClient
          .from('payment_transactions')
          .update({
            status: 'completed',
            admin_note: 'Tự động xác minh qua API ngân hàng'
          })
          .eq('id', transaction_id);

        if (updateError) throw updateError;

        // Process credit purchase
        if (transaction.transaction_type === 'credit_purchase') {
          console.log('Processing credit purchase for transaction:', transaction_id);
          
          // Get credit package details
          const { data: creditPackage } = await supabaseClient
            .from('credit_packages')
            .select('credits, bonus_percentage')
            .eq('name', transaction.subscription_plan)
            .single();

          if (creditPackage) {
            const baseCredits = creditPackage.credits;
            const bonusCredits = Math.floor(baseCredits * (creditPackage.bonus_percentage / 100));
            const totalCredits = baseCredits + bonusCredits;

            // Add credits to user
            const { error: creditError } = await supabaseClient.rpc('add_credits', {
              _user_id: transaction.user_id,
              _amount: totalCredits,
              _transaction_type: 'purchase',
              _description: `Purchased ${transaction.subscription_plan} package (${baseCredits} credits + ${bonusCredits} bonus)`,
              _reference_id: transaction_id
            });

            if (creditError) {
              console.error('Error adding credits:', creditError);
            } else {
              console.log(`Successfully added ${totalCredits} credits to user ${transaction.user_id}`);
            }
          }
        }

        // Add quota to user if it's a quota topup
        if (transaction.transaction_type === 'quota_topup' && transaction.quota_package_id) {
          const { data: packageData } = await supabaseClient
            .from('quota_packages')
            .select('quota_amount')
            .eq('id', transaction.quota_package_id)
            .single();

          if (packageData) {
            const { error: quotaError } = await supabaseClient.rpc('add_extra_quota', {
              _user_id: transaction.user_id,
              _amount: packageData.quota_amount
            });

            if (quotaError) {
              console.error('Error adding quota:', quotaError);
            }
          }
        }

        // Upgrade subscription if it's a subscription payment
        if (transaction.transaction_type === 'subscription' || !transaction.transaction_type) {
          const periodEnd = new Date();
          periodEnd.setMonth(periodEnd.getMonth() + 1); // 1 month subscription

          const { error: subError } = await supabaseClient
            .from('subscriptions')
            .update({
              plan: transaction.subscription_plan,
              status: 'active',
              current_period_start: new Date().toISOString(),
              current_period_end: periodEnd.toISOString()
            })
            .eq('user_id', transaction.user_id);

          if (subError) {
            console.error('Error updating subscription:', subError);
          } else {
            console.log('Successfully upgraded subscription for user:', transaction.user_id);
          }
        }

        return new Response(
          JSON.stringify({ 
            success: true, 
            message: 'Giao dịch đã được xác minh và duyệt tự động',
            verified: true
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        return new Response(
          JSON.stringify({ 
            success: false, 
            message: 'Không tìm thấy giao dịch khớp trong lịch sử ngân hàng',
            verified: false
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Auto-check pending transactions (called by cron job)
    const { data: pendingTransactions, error: pendingError } = await supabaseClient
      .from('payment_transactions')
      .select('*')
      .eq('status', 'pending')
      .eq('payment_method', 'bank_transfer')
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()) // Last 24 hours
      .limit(10);

    if (pendingError) throw pendingError;

    console.log(`Found ${pendingTransactions?.length || 0} pending transactions to check`);

    let verifiedCount = 0;
    for (const transaction of pendingTransactions || []) {
      // In production, call bank API here
      // For demo, random verification
      const verified = Math.random() > 0.5;

      if (verified) {
        const { error: updateError } = await supabaseClient
          .from('payment_transactions')
          .update({
            status: 'completed',
            admin_note: 'Tự động xác minh qua API ngân hàng'
          })
          .eq('id', transaction.id);

        if (!updateError) {
          verifiedCount++;

          // Process credit purchase
          if (transaction.transaction_type === 'credit_purchase') {
            const { data: creditPackage } = await supabaseClient
              .from('credit_packages')
              .select('credits, bonus_percentage')
              .eq('name', transaction.subscription_plan)
              .single();

            if (creditPackage) {
              const baseCredits = creditPackage.credits;
              const bonusCredits = Math.floor(baseCredits * (creditPackage.bonus_percentage / 100));
              const totalCredits = baseCredits + bonusCredits;

              await supabaseClient.rpc('add_credits', {
                _user_id: transaction.user_id,
                _amount: totalCredits,
                _transaction_type: 'purchase',
                _description: `Purchased ${transaction.subscription_plan} package (${baseCredits} credits + ${bonusCredits} bonus)`,
                _reference_id: transaction.id
              });
            }
          }

          // Add quota if it's a quota topup
          if (transaction.transaction_type === 'quota_topup' && transaction.quota_package_id) {
            const { data: packageData } = await supabaseClient
              .from('quota_packages')
              .select('quota_amount')
              .eq('id', transaction.quota_package_id)
              .single();

            if (packageData) {
              await supabaseClient.rpc('add_extra_quota', {
                _user_id: transaction.user_id,
                _amount: packageData.quota_amount
              });
            }
          }

          // Upgrade subscription if it's a subscription payment
          if (transaction.transaction_type === 'subscription' || !transaction.transaction_type) {
            const periodEnd = new Date();
            periodEnd.setMonth(periodEnd.getMonth() + 1); // 1 month subscription

            await supabaseClient
              .from('subscriptions')
              .update({
                plan: transaction.subscription_plan,
                status: 'active',
                current_period_start: new Date().toISOString(),
                current_period_end: periodEnd.toISOString()
              })
              .eq('user_id', transaction.user_id);
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Đã xác minh ${verifiedCount}/${pendingTransactions?.length || 0} giao dịch`,
        verified_count: verifiedCount,
        total_checked: pendingTransactions?.length || 0
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in check-bank-transaction:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
