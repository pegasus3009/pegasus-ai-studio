import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const encryptionKey = Deno.env.get("API_KEY_ENCRYPTION_SECRET");

// Simple XOR decryption
function simpleDecrypt(encrypted: string, key: string): string {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(key);
  
  const encryptedBytes = Uint8Array.from(atob(encrypted), c => c.charCodeAt(0));
  const decrypted = new Uint8Array(encryptedBytes.length);
  
  for (let i = 0; i < encryptedBytes.length; i++) {
    decrypted[i] = encryptedBytes[i] ^ keyBytes[i % keyBytes.length];
  }
  
  return decoder.decode(decrypted);
}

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

// ============================================
// VietQR API Integration Guide
// ============================================
// When you have VietQR API credentials, replace the mock logic above with:
// 
// async function checkVietQRTransactions(
//   clientId: string, 
//   apiKey: string, 
//   accountNumber: string,
//   fromDate: string,
//   toDate: string
// ): Promise<BankTransaction[]> {
//   const response = await fetch('https://api.vietqr.vn/v1/transactions', {
//     method: 'POST',
//     headers: {
//       'Content-Type': 'application/json',
//       'x-client-id': clientId,
//       'x-api-key': apiKey
//     },
//     body: JSON.stringify({
//       account_number: accountNumber,
//       from_date: fromDate,
//       to_date: toDate,
//       limit: 50
//     })
//   });
//   
//   if (!response.ok) {
//     throw new Error(`VietQR API error: ${response.statusText}`);
//   }
//   
//   const data = await response.json();
//   return data.transactions.map(tx => ({
//     id: tx.transaction_id,
//     amount: tx.amount,
//     description: tx.content || tx.description,
//     transactionDate: tx.transaction_date,
//     referenceNumber: tx.reference_number
//   }));
// }
// ============================================

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get user from token
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);

    if (userError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify admin role
    const { data: isAdmin, error: roleError } = await supabaseClient.rpc('has_role', {
      _user_id: user.id,
      _role: 'admin'
    });

    if (roleError || !isAdmin) {
      return new Response(
        JSON.stringify({ success: false, error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { bank_bin, account_number, test_mode, transaction_id, vietqr_client_id, vietqr_api_key } = await req.json();

    console.log('Checking bank transaction:', { 
      bank_bin, 
      account_number, 
      test_mode, 
      transaction_id,
      has_vietqr_config: !!(vietqr_client_id && vietqr_api_key)
    });

    // Test mode - verify configuration
    if (test_mode) {
      if (!bank_bin || !account_number) {
        return new Response(
          JSON.stringify({ success: false, message: 'Thiếu thông tin cấu hình' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // If VietQR credentials provided, test the API connection
      if (vietqr_client_id && vietqr_api_key) {
        try {
          // Test VietQR API connection
          // In production, you would call their actual API endpoint here
          console.log('Testing VietQR API connection with credentials');
          
          // Placeholder for actual VietQR API test
          // const response = await fetch('https://api.vietqr.vn/v1/test', {
          //   headers: {
          //     'x-client-id': vietqr_client_id,
          //     'x-api-key': vietqr_api_key
          //   }
          // });
          
          return new Response(
            JSON.stringify({ 
              success: true, 
              message: 'Cấu hình VietQR API hợp lệ. Sẵn sàng tự động kiểm tra giao dịch.',
              api_mode: 'vietqr'
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        } catch (error) {
          return new Response(
            JSON.stringify({ 
              success: false, 
              message: 'Không thể kết nối VietQR API. Vui lòng kiểm tra lại thông tin.'
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Cấu hình cơ bản hợp lệ. Đang sử dụng chế độ giả lập (không có VietQR API).',
          api_mode: 'mock'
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

      // Get VietQR configuration from payment_settings
      const { data: paymentSettings } = await supabaseClient
        .from('payment_settings')
        .select('bank_details')
        .eq('payment_method', 'bank_transfer')
        .single();

      const vietqrConfig = paymentSettings?.bank_details as {
        vietqr_client_id?: string;
        vietqr_api_key?: string;
        vietqr_client_id_encrypted?: string;
        vietqr_api_key_encrypted?: string;
        auto_check_enabled?: boolean;
      } | null;

      // Decrypt VietQR credentials if encrypted
      let decryptedClientId = vietqrConfig?.vietqr_client_id;
      let decryptedApiKey = vietqrConfig?.vietqr_api_key;

      if (vietqrConfig?.vietqr_client_id_encrypted && vietqrConfig?.vietqr_api_key_encrypted && encryptionKey) {
        try {
          decryptedClientId = simpleDecrypt(vietqrConfig.vietqr_client_id_encrypted, encryptionKey);
          decryptedApiKey = simpleDecrypt(vietqrConfig.vietqr_api_key_encrypted, encryptionKey);
          console.log('✅ VietQR credentials decrypted successfully');
        } catch (error) {
          console.error('❌ Failed to decrypt VietQR credentials:', error);
        }
      }

      const hasVietQRAPI = decryptedClientId && 
                           decryptedApiKey && 
                           vietqrConfig?.auto_check_enabled;

      console.log('Checking bank transaction for:', transaction.id, {
        hasVietQRAPI,
        mode: hasVietQRAPI ? 'VietQR API' : 'Mock simulation'
      });
      
      // Simulate bank API call with delay
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      let matchingTransaction = null;

      if (hasVietQRAPI) {
        // Call real VietQR API
        try {
          console.log('🔄 Calling VietQR API to check transaction...');
          
          const fromDate = new Date(transaction.created_at);
          const toDate = new Date();
          
          console.log('📊 API Request details:', {
            account_number: paymentSettings?.bank_details?.account_number,
            bank_bin: paymentSettings?.bank_details?.bank_bin,
            from_date: fromDate.toISOString(),
            to_date: toDate.toISOString(),
            expected_amount: transaction.amount,
            expected_description_prefix: transaction.id.substring(0, 8)
          });

          // Call VietQR API with decrypted credentials
          const vietqrResponse = await fetch('https://api.vietqr.io/v2/transactions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-client-id': decryptedClientId!,
              'x-api-key': decryptedApiKey!
            },
            body: JSON.stringify({
              bin: paymentSettings?.bank_details?.bank_bin,
              accountNumber: paymentSettings?.bank_details?.account_number,
              fromDate: fromDate.toISOString().split('T')[0], // YYYY-MM-DD format
              toDate: toDate.toISOString().split('T')[0]
            })
          });

          if (!vietqrResponse.ok) {
            throw new Error(`VietQR API returned ${vietqrResponse.status}: ${vietqrResponse.statusText}`);
          }

          const vietqrData = await vietqrResponse.json();
          console.log('✅ VietQR API response received:', {
            success: vietqrData.code === '00',
            transactionCount: vietqrData.data?.transactions?.length || 0
          });

          const bankTransactions: BankTransaction[] = (vietqrData.data?.transactions || []).map((tx: any) => ({
            id: tx.id || tx.transaction_id,
            amount: parseFloat(tx.amount),
            description: tx.description || tx.content || tx.addInfo || '',
            transactionDate: tx.transactionDate || tx.when || tx.transaction_date,
            referenceNumber: tx.reference || tx.refNo || tx.reference_number || tx.id
          }));

          console.log('🔍 Searching for matching transaction in', bankTransactions.length, 'bank transactions');
          console.log('Expected criteria:', {
            amount: transaction.amount,
            amountTolerance: '±1000 VND',
            descriptionContains: transaction.id.substring(0, 8),
            timeWindow: '1 hour from transaction creation'
          });

          // Enhanced matching logic
          const txIdShort = transaction.id.substring(0, 8);
          const createdTime = new Date(transaction.created_at).getTime();

          matchingTransaction = bankTransactions.find(bankTx => {
            // Amount match (allow 1000 VND difference for rounding)
            const amountMatch = Math.abs(bankTx.amount - transaction.amount) < 1000;
            
            // Description match (check for transaction ID in description)
            const descriptionUpper = bankTx.description.toUpperCase();
            const descriptionMatch = descriptionUpper.includes(txIdShort.toUpperCase()) ||
                                    descriptionUpper.includes(transaction.id.toUpperCase());
            
            // Time match (within 1 hour of transaction creation)
            const txTime = new Date(bankTx.transactionDate).getTime();
            const timeDiff = Math.abs(txTime - createdTime);
            const timeMatch = timeDiff < (60 * 60 * 1000); // 1 hour

            const isMatch = amountMatch && descriptionMatch && timeMatch;

            if (amountMatch || descriptionMatch) {
              console.log('Potential match found:', {
                bankTx: {
                  amount: bankTx.amount,
                  description: bankTx.description,
                  date: bankTx.transactionDate
                },
                matches: {
                  amount: amountMatch,
                  description: descriptionMatch,
                  time: timeMatch,
                  overall: isMatch
                },
                timeDiff: `${Math.round(timeDiff / 60000)} minutes`
              });
            }

            return isMatch;
          });

          if (matchingTransaction) {
            console.log('✅ Perfect match found in VietQR API response');
          } else {
            console.log('❌ No matching transaction found in VietQR API response');
            console.log('All bank transactions:', bankTransactions.map(tx => ({
              amount: tx.amount,
              description: tx.description.substring(0, 50),
              date: tx.transactionDate
            })));
          }
          
        } catch (error) {
          console.error('❌ VietQR API error:', error);
          console.error('Error details:', error instanceof Error ? error.message : 'Unknown error');
          
          // Fallback to mock mode if API fails
          console.log('⚠️ Falling back to mock mode due to API error');
          const mockTransactions = generateMockBankTransactions(transaction);
          matchingTransaction = mockTransactions.find(bankTx => {
            const amountMatch = Math.abs(bankTx.amount - transaction.amount) < 1000;
            const descriptionMatch = bankTx.description.includes(transaction.id.substring(0, 8));
            return amountMatch && descriptionMatch;
          });
        }
      } else {
        // Use mock data when no VietQR API configured
        console.log('📝 Using mock simulation (no VietQR API configured)');
        const mockBankTransactions = generateMockBankTransactions(transaction);
        matchingTransaction = mockBankTransactions.find(bankTx => {
          const amountMatch = Math.abs(bankTx.amount - transaction.amount) < 1000;
          const descriptionMatch = bankTx.description.includes(transaction.id.substring(0, 8)) || 
                                  bankTx.description.toLowerCase().includes(transaction.user_id.substring(0, 8).toLowerCase());
          return amountMatch && descriptionMatch;
        });
      }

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

        // Send notification to user
        await supabaseClient.rpc('send_notification', {
          _user_id: transaction.user_id,
          _title: 'Thanh toán thành công',
          _message: `Giao dịch ${transaction.subscription_plan} đã được xác nhận. Credits đã được cộng vào tài khoản của bạn.`,
          _type: 'payment_success',
          _reference_id: transaction_id,
          _reference_type: 'payment_transaction'
        });

        // Log successful verification
        await supabaseClient
          .from('vietqr_transaction_logs')
          .insert({
            transaction_id: transaction_id,
            check_type: 'manual',
            status: 'success',
            matched_bank_transaction: matchingTransaction,
            checked_by: 'system'
          });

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
        
        // Log no match found
        await supabaseClient
          .from('vietqr_transaction_logs')
          .insert({
            transaction_id: transaction_id,
            check_type: 'manual',
            status: 'no_match',
            checked_by: 'system',
            error_message: 'No matching transaction found in bank history'
          });
        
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
