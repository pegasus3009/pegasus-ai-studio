import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle, XCircle, Clock, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { PaymentQRCode } from "@/components/PaymentQRCode";

interface PaymentTransaction {
  id: string;
  subscription_plan: string;
  amount: number;
  status: string;
  payment_method: string;
  created_at: string;
  bank_info: {
    transaction_code?: string;
  } | null;
}

export default function PaymentStatus() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const transactionId = searchParams.get("id");
  
  const [transaction, setTransaction] = useState<PaymentTransaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [bankDetails, setBankDetails] = useState<any>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }

    if (!transactionId) {
      toast.error(t('payment_status.no_id', 'Không tìm thấy mã giao dịch'));
      navigate("/payment-history");
      return;
    }

    fetchTransaction();
    
    // Set up real-time subscription
    const channel = supabase
      .channel('payment-status-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'payment_transactions',
          filter: `id=eq.${transactionId}`
        },
        (payload) => {
          console.log('Real-time update:', payload);
          const updatedTransaction = payload.new as any;
          setTransaction(updatedTransaction);
          
          if (updatedTransaction.status === 'completed') {
            toast.success(t('payment_status.completed', '✅ Thanh toán thành công!'));
          } else if (['rejected', 'expired', 'failed'].includes(updatedTransaction.status)) {
            toast.error(t('payment_status.failed', '❌ Thanh toán thất bại'));
          }
        }
      )
      .subscribe();

    // Auto-check transaction after 5 seconds if pending
    const autoCheckTimer = setTimeout(() => {
      if (transaction?.status === 'pending') {
        checkTransaction();
      }
    }, 5000);

    // Set up periodic check every 30 seconds for pending transactions
    const intervalId = setInterval(() => {
      if (transaction?.status === 'pending') {
        checkTransaction();
      }
    }, 30000);

    return () => {
      supabase.removeChannel(channel);
      clearTimeout(autoCheckTimer);
      clearInterval(intervalId);
    };
  }, [user, transactionId, navigate, transaction]);

  const fetchTransaction = async () => {
    try {
      const { data, error } = await supabase
        .from('payment_transactions')
        .select('*')
        .eq('id', transactionId)
        .eq('user_id', user?.id)
        .maybeSingle();

      if (error) throw error;
      
      if (!data) {
        toast.error(t('payment_status.not_found', 'Không tìm thấy giao dịch'));
        navigate("/payment-history");
        return;
      }

      setTransaction(data as any);
      
      // Fetch bank details for VietQR
      const { data: bankSettings } = await supabase
        .from('payment_settings')
        .select('bank_details')
        .eq('payment_method', 'bank_transfer')
        .single();
      
      if (bankSettings?.bank_details) {
        setBankDetails(bankSettings.bank_details);
      }
    } catch (error) {
      console.error('Error fetching transaction:', error);
      toast.error(t('payment_status.fetch_error', 'Lỗi khi tải thông tin giao dịch'));
    } finally {
      setLoading(false);
    }
  };

  const checkTransaction = async () => {
    if (!transactionId || checking) return;
    
    setChecking(true);
    toast.info('Đang kiểm tra giao dịch ngân hàng...');
    
    try {
      const { data, error } = await supabase.functions.invoke('check-bank-transaction', {
        body: { transaction_id: transactionId }
      });

      if (error) throw error;

      console.log('Check transaction result:', data);
      
      if (data.verified) {
        toast.success(data.message || 'Đã xác nhận thanh toán thành công!');
        // Reload transaction data
        await fetchTransaction();
      } else {
        toast.info(data.message || 'Chưa phát hiện giao dịch. Vui lòng thử lại sau.');
      }
    } catch (error) {
      console.error('Error checking transaction:', error);
      toast.error('Lỗi khi kiểm tra giao dịch. Vui lòng thử lại.');
    } finally {
      setChecking(false);
    }
  };

  const getStatusIcon = () => {
    if (!transaction) return <Clock className="h-12 w-12 text-muted-foreground" />;
    
    switch (transaction.status) {
      case 'completed':
        return <CheckCircle className="h-12 w-12 text-green-500" />;
      case 'rejected':
      case 'expired':
      case 'failed':
        return <XCircle className="h-12 w-12 text-red-500" />;
      case 'pending':
        return <Clock className="h-12 w-12 text-yellow-500 animate-pulse" />;
      default:
        return <Clock className="h-12 w-12 text-muted-foreground" />;
    }
  };

  const getStatusText = () => {
    if (!transaction) return '';
    
    switch (transaction.status) {
      case 'completed':
        return t('payment_status.status_completed', 'Thanh toán thành công');
      case 'rejected':
      case 'expired':
      case 'failed':
        return t('payment_status.status_failed', 'Thanh toán thất bại');
      case 'pending':
        return t('payment_status.status_pending', 'Đang chờ thanh toán');
      default:
        return transaction.status;
    }
  };

  const getStatusDescription = () => {
    if (!transaction) return '';
    
    switch (transaction.status) {
      case 'completed':
        return t('payment_status.desc_completed', 'Credits đã được cộng vào tài khoản của bạn');
      case 'rejected':
      case 'expired':
      case 'failed':
        return t('payment_status.desc_failed', 'Giao dịch không thành công. Vui lòng thử lại');
      case 'pending':
        return t('payment_status.desc_pending', 'Vui lòng hoàn tất thanh toán qua chuyển khoản ngân hàng. Trang này sẽ tự động cập nhật khi thanh toán hoàn tất.');
      default:
        return '';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20 py-12 px-4">
      <div className="container max-w-2xl mx-auto">
        <Button
          variant="ghost"
          onClick={() => navigate("/payment-history")}
          className="mb-6"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('payment_status.back', 'Quay lại')}
        </Button>

        <Card className="p-8">
          <div className="flex flex-col items-center text-center space-y-6">
            {getStatusIcon()}
            
            <div className="space-y-2">
              <h1 className="text-2xl font-bold">{getStatusText()}</h1>
              <p className="text-muted-foreground">{getStatusDescription()}</p>
            </div>

            {transaction?.status === 'pending' && bankDetails && (
              <div className="w-full">
                <PaymentQRCode
                  paymentMethod={transaction.payment_method}
                  amount={transaction.amount}
                  currency="VND"
                  transactionId={transaction.id}
                  bankDetails={bankDetails}
                />
              </div>
            )}

            {transaction && (
              <div className="w-full space-y-4 text-left">
                <div className="grid grid-cols-2 gap-4 p-4 bg-secondary/50 rounded-lg">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {t('payment_status.package', 'Gói')}
                    </p>
                    <p className="font-semibold">{transaction.subscription_plan}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      {t('payment_status.amount', 'Số tiền')}
                    </p>
                    <p className="font-semibold">
                      {transaction.amount.toLocaleString('vi-VN')} VND
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">
                      {t('payment_status.transaction_id', 'Mã giao dịch')}
                    </p>
                    <p className="font-mono text-sm">{transaction.id.slice(0, 8)}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-muted-foreground">
                      {t('payment_status.created_at', 'Ngày tạo')}
                    </p>
                    <p className="text-sm">
                      {new Date(transaction.created_at).toLocaleString('vi-VN')}
                    </p>
                  </div>
                </div>


                {transaction.status === 'pending' && (
                  <Button
                    className="w-full"
                    onClick={checkTransaction}
                    disabled={checking}
                  >
                    {checking ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Đang kiểm tra...
                      </>
                    ) : (
                      'Kiểm tra thanh toán'
                    )}
                  </Button>
                )}

                {transaction.status === 'completed' && (
                  <Button
                    className="w-full"
                    onClick={() => navigate("/credits-dashboard")}
                  >
                    {t('payment_status.view_credits', 'Xem Credits')}
                  </Button>
                )}

                {['rejected', 'expired', 'failed'].includes(transaction.status) && (
                  <Button
                    className="w-full"
                    onClick={() => navigate("/premium")}
                  >
                    {t('payment_status.try_again', 'Thử lại')}
                  </Button>
                )}
              </div>
            )}

            {transaction?.status === 'pending' && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('payment_status.auto_update', 'Tự động cập nhật khi có thay đổi...')}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
