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

      // IMPORTANT: In a real implementation, you would:
      // 1. Call the bank's API to check transaction history (VietQR, Banking APIs)
      // 2. Match the transaction amount and description
      // 3. Verify the transaction is legitimate
      
      // For now, transactions stay PENDING and require manual admin approval
      // This prevents automatic crediting without actual payment

      console.log('Transaction recorded. Waiting for admin verification:', transaction.id);

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Giao dịch đã được ghi nhận. Vui lòng chờ admin xác minh thanh toán (thường trong 5-30 phút).',
          verified: false,
          status: 'pending'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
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
    // In production, this would call bank API to verify pending transactions
    // For now, all transactions require manual admin approval
    console.log('Auto-verification disabled. All transactions require manual admin approval.');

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
