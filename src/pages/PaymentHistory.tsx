import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatMoney } from "@/lib/money";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Receipt,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface PaymentTransaction {
  id: string;
  amount: number;
  currency: string;
  status: string;
  payment_method: string;
  transaction_type: string;
  subscription_plan: string;
  created_at: string;
  admin_note: string | null;
}

export default function PaymentHistory() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }

    fetchTransactions();
  }, [user, navigate]);

  const fetchTransactions = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('payment_transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setTransactions(data || []);
    } catch (error) {
      console.error('Error fetching payment transactions:', error);
      toast.error(t('payment.load_error', 'Không thể tải lịch sử thanh toán'));
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'pending':
        return <Clock className="w-5 h-5 text-yellow-500" />;
      case 'rejected':
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'expired':
      case 'refunded':
      case 'cancelled':
        return <AlertCircle className="w-5 h-5 text-gray-500" />;
      default:
        return <Receipt className="w-5 h-5" />;
    }
  };

  const getStatusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      'completed': t('payment.status_completed', 'Hoàn thành'),
      'pending': t('payment.status_pending', 'Đang chờ'),
      'failed': t('payment.status_failed', 'Thất bại'),
      'cancelled': t('payment.status_cancelled', 'Đã hủy'),
      'rejected': 'Thất bại / Failed',
      'expired': 'Hết hạn / Expired',
      'refunded': 'Đã hoàn tiền / Refunded',
    };
    return labels[status] || status;
  };

  const getStatusDescription = (status: string): string => {
    const descriptions: Record<string, string> = {
      'completed': t('payment.status_desc_completed', 'Giao dịch đã hoàn thành và credits đã được cộng vào tài khoản'),
      'pending': t('payment.status_desc_pending', 'Đang chờ xác nhận thanh toán từ hệ thống'),
      'failed': t('payment.status_desc_failed', 'Giao dịch không thành công'),
      'cancelled': t('payment.status_desc_cancelled', 'Giao dịch đã bị hủy'),
      'rejected': 'Giao dịch không thành công hoặc đã bị hủy / The payment failed or was cancelled',
      'expired': 'Giao dịch đã hết hạn / The payment expired',
      'refunded': 'Giao dịch đã được hoàn tiền / The payment was refunded',
    };
    return descriptions[status] || '';
  };

  const getStatusColor = (status: string): string => {
    const colors: Record<string, string> = {
      'completed': 'bg-green-500/10 text-green-500 border-green-500/20',
      'pending': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
      'failed': 'bg-red-500/10 text-red-500 border-red-500/20',
      'cancelled': 'bg-gray-500/10 text-gray-500 border-gray-500/20',
      'rejected': 'bg-red-500/10 text-red-500 border-red-500/20',
      'expired': 'bg-gray-500/10 text-gray-500 border-gray-500/20',
      'refunded': 'bg-gray-500/10 text-gray-500 border-gray-500/20',
    };
    return colors[status] || 'bg-muted text-muted-foreground';
  };

  const getPaymentMethodLabel = (method: string): string => {
    const labels: Record<string, string> = {
      'bank_transfer': t('payment.method_bank', 'Chuyển khoản'),
      'crypto': t('payment.method_crypto', 'Crypto'),
      'picoin': t('payment.method_picoin', 'Pi Coin'),
      'pi_coin': 'Pi Network',
    };
    return labels[method] || method;
  };

  const getTransactionTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      'credit_purchase': t('payment.type_credit', 'Mua credits'),
      'subscription': t('payment.type_subscription', 'Đăng ký gói'),
      'quota_topup': t('payment.type_quota', 'Nạp quota'),
    };
    return labels[type] || type;
  };

  const formatAmount = (amount: number, currency: string): string => {
    return formatMoney(amount, currency);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      <div className="container mx-auto px-4 pt-24 pb-12">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-3 mb-2">
            <Receipt className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">
              {t('payment.history_title', 'Lịch sử thanh toán')}
            </h1>
          </div>
          <p className="text-muted-foreground mb-8">
            {t('payment.history_subtitle', 'Xem chi tiết tất cả các giao dịch thanh toán của bạn')}
          </p>

          <Card>
            <CardHeader>
              <CardTitle>{t('payment.recent_payments', 'Thanh toán gần đây')}</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-4 p-4">
                      <Skeleton className="w-10 h-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="h-6 w-24" />
                    </div>
                  ))}
                </div>
              ) : transactions.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Receipt className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>{t('payment.no_transactions', 'Chưa có giao dịch thanh toán nào')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex items-start gap-4 p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                    >
                      <div className="mt-1">
                        {getStatusIcon(transaction.status)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-3 flex-wrap">
                          <p className="font-semibold text-base">
                            {transaction.subscription_plan}
                          </p>
                        </div>
                        
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge 
                              variant="outline" 
                              className={`${getStatusColor(transaction.status)} font-medium`}
                            >
                              {getStatusLabel(transaction.status)}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {getPaymentMethodLabel(transaction.payment_method)}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(transaction.created_at), 'dd/MM/yyyy HH:mm')}
                            </span>
                          </div>
                          
                          <p className={`text-sm font-medium ${
                            transaction.status === 'completed' 
                              ? 'text-green-600 dark:text-green-400' 
                              : transaction.status === 'pending'
                              ? 'text-yellow-600 dark:text-yellow-400'
                              : 'text-muted-foreground'
                          }`}>
                            {getStatusDescription(transaction.status)}
                          </p>
                          
                          {transaction.admin_note && (
                            <p className="text-xs italic text-muted-foreground">
                              📝 {transaction.admin_note}
                            </p>
                          )}
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <div className="text-lg font-bold">
                          {formatAmount(transaction.amount, transaction.currency)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
