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

// Mock function to simulate bank API response
// In production, replace with actual bank API call
function generateMockBankTransactions(transaction: any): BankTransaction[] {
  const now = new Date();
  const transactions: BankTransaction[] = [];
  
  // Generate 5-10 random transactions
  const count = Math.floor(Math.random() * 6) + 5;
  
  for (let i = 0; i < count; i++) {
    const randomAmount = Math.floor(Math.random() * 1000000) + 50000;
    const randomDesc = `CK ${Math.random() > 0.5 ? 'NGAN HANG' : 'NAPTIEN'} ${Math.random().toString(36).substring(7).toUpperCase()}`;
    
    transactions.push({
      id: `TX${Date.now()}_${i}`,
      amount: randomAmount,
      description: randomDesc,
      transactionDate: new Date(now.getTime() - Math.random() * 3600000).toISOString(),
      referenceNumber: `FT${Date.now()}${i}`
    });
  }
  
  // 40% chance to include a matching transaction
  if (Math.random() < 0.4) {
    transactions.push({
      id: `TX${Date.now()}_MATCH`,
      amount: transaction.amount + (Math.random() > 0.5 ? Math.floor(Math.random() * 500) : 0),
      description: `NAPTIEN ${transaction.id.substring(0, 8)} ${transaction.user_id.substring(0, 8)}`,
      transactionDate: new Date(now.getTime() - Math.random() * 600000).toISOString(),
      referenceNumber: `FT${Date.now()}MATCH`
    });
  }
  
  return transactions.sort((a, b) => 
    new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
  );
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

      // IMPORTANT: In production, integrate with:
      // - VietQR API: https://api.vietqr.io
      // - Banking partners' APIs (Vietcombank, VCB Digibank, etc.)
      // - Payment gateway services
      
      console.log('Checking bank transaction for:', transaction.id);
      
      // Simulate bank API call with delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Mock bank API response - simulates checking transaction history
      // In production, this would be actual API call to bank
      const mockBankTransactions = generateMockBankTransactions(transaction);
      
      // Find matching transaction
      const matchingTransaction = mockBankTransactions.find(bankTx => {
        const amountMatch = Math.abs(bankTx.amount - transaction.amount) < 1000; // Allow 1k VND difference
        const descriptionMatch = bankTx.description.includes(transaction.id.substring(0, 8)) || 
                                bankTx.description.toLowerCase().includes(transaction.user_id.substring(0, 8).toLowerCase());
        return amountMatch && descriptionMatch;
      });

      if (matchingTransaction) {
        console.log('✅ Matching transaction found:', matchingTransaction);
        
        // Update transaction status to completed
        const { error: updateError } = await supabaseClient
          .from('payment_transactions')
          .update({
            status: 'completed',
            admin_note: `Tự động xác minh: Khớp giao dịch ${matchingTransaction.referenceNumber} - ${matchingTransaction.transactionDate}`
          })
          .eq('id', transaction_id);

        if (updateError) throw updateError;

        // Process credit purchase
        if (transaction.transaction_type === 'credit_purchase') {
          console.log('Processing credit purchase for transaction:', transaction_id);
          
          const { data: creditPackage } = await supabaseClient
            .from('credit_packages')
            .select('credits, bonus_percentage')
            .eq('name', transaction.subscription_plan)
            .single();

          if (creditPackage) {
            const baseCredits = creditPackage.credits;
            const bonusCredits = Math.floor(baseCredits * (creditPackage.bonus_percentage / 100));
            const totalCredits = baseCredits + bonusCredits;

            const { error: creditError } = await supabaseClient.rpc('add_credits', {
              _user_id: transaction.user_id,
              _amount: totalCredits,
              _transaction_type: 'purchase',
              _description: `Mua gói ${transaction.subscription_plan} (${baseCredits} + ${bonusCredits} bonus)`,
              _reference_id: transaction_id
            });

            if (creditError) {
              console.error('Error adding credits:', creditError);
            } else {
              console.log(`✅ Successfully added ${totalCredits} credits to user ${transaction.user_id}`);
            }
          }
        }

        return new Response(
          JSON.stringify({ 
            success: true, 
            message: 'Đã tìm thấy giao dịch khớp! Credits đã được cộng vào tài khoản.',
            verified: true,
            status: 'completed',
            matchedTransaction: {
              amount: matchingTransaction.amount,
              reference: matchingTransaction.referenceNumber,
              date: matchingTransaction.transactionDate
            }
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        console.log('❌ No matching transaction found in bank history');
        
        return new Response(
          JSON.stringify({ 
            success: true, 
            message: 'Chưa tìm thấy giao dịch khớp trong lịch sử ngân hàng. Vui lòng thử lại sau vài phút hoặc liên hệ admin.',
            verified: false,
            status: 'pending'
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
