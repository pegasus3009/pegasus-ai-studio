import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ArrowUpRight, 
  ArrowDownRight, 
  Gift, 
  CreditCard, 
  Users, 
  TrendingUp 
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface Transaction {
  id: string;
  amount: number;
  transaction_type: string;
  description: string | null;
  created_at: string;
}

export default function TransactionHistory() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }

    fetchTransactions();
    setupRealtimeSubscription();
  }, [user, navigate]);

  const fetchTransactions = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('credit_transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setTransactions(data || []);
    } catch (error) {
      console.error('Error fetching transactions:', error);
      toast.error(t('credits.load_error', 'Không thể tải lịch sử giao dịch'));
    } finally {
      setLoading(false);
    }
  };

  const setupRealtimeSubscription = () => {
    if (!user) return;

    const channel = supabase
      .channel('transaction-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'credit_transactions',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          const newTransaction = payload.new as Transaction;
          
          // Add to list
          setTransactions(prev => [newTransaction, ...prev]);

          // Show notification based on transaction type
          if (newTransaction.amount > 0) {
            const message = getNotificationMessage(newTransaction);
            toast.success(message, {
              duration: 5000,
              icon: getTransactionIcon(newTransaction.transaction_type),
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const getNotificationMessage = (transaction: Transaction): string => {
    const amount = Math.abs(transaction.amount);
    
    switch (transaction.transaction_type) {
      case 'referral_signup':
        return t('credits.notification_referral_signup', `🎉 Bạn nhận được ${amount} credits từ người bạn đăng ký!`);
      case 'referral_topup_bonus':
        return t('credits.notification_topup_bonus', `💰 Bạn nhận được ${amount} credits (20% bonus) từ người bạn nạp tiền!`);
      case 'credit_purchase':
        return t('credits.notification_purchase_success', `✅ Nạp thành công ${amount} credits!`);
      case 'daily':
        return t('credits.notification_daily', `🎁 Nhận ${amount} credits miễn phí hàng ngày!`);
      case 'welcome':
        return t('credits.notification_welcome', `🌟 Chào mừng! Bạn nhận được ${amount} credits!`);
      default:
        return t('credits.notification_received', `Bạn nhận được ${amount} credits!`);
    }
  };

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'referral_signup':
      case 'referral_topup_bonus':
        return <Users className="w-4 h-4" />;
      case 'credit_purchase':
        return <CreditCard className="w-4 h-4" />;
      case 'daily':
      case 'welcome':
        return <Gift className="w-4 h-4" />;
      case 'usage':
        return <TrendingUp className="w-4 h-4" />;
      default:
        return <ArrowUpRight className="w-4 h-4" />;
    }
  };

  const getTransactionTypeLabel = (type: string): string => {
    const labels: Record<string, string> = {
      'referral_signup': t('credits.referral_bonus', 'Thưởng giới thiệu'),
      'referral_topup_bonus': t('credits.topup_bonus', 'Thưởng nạp tiền (20%)'),
      'credit_purchase': t('credits.purchase', 'Mua credits'),
      'daily': t('credits.daily_credits', 'Credits hàng ngày'),
      'welcome': t('credits.welcome_credits', 'Credits chào mừng'),
      'usage': t('credits.usage', 'Sử dụng'),
    };
    return labels[type] || type;
  };

  const getTransactionColor = (type: string): string => {
    const colors: Record<string, string> = {
      'referral_signup': 'bg-purple-500/10 text-purple-500 border-purple-500/20',
      'referral_topup_bonus': 'bg-green-500/10 text-green-500 border-green-500/20',
      'credit_purchase': 'bg-blue-500/10 text-blue-500 border-blue-500/20',
      'daily': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
      'welcome': 'bg-pink-500/10 text-pink-500 border-pink-500/20',
      'usage': 'bg-red-500/10 text-red-500 border-red-500/20',
    };
    return colors[type] || 'bg-muted text-muted-foreground';
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      <div className="container mx-auto px-4 pt-24 pb-12">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold mb-2">{t('credits.transaction_history', 'Lịch sử giao dịch')}</h1>
          <p className="text-muted-foreground mb-8">
            {t('credits.view_all_transactions', 'Xem chi tiết tất cả các giao dịch credits của bạn')}
          </p>

          <Card>
            <CardHeader>
              <CardTitle>{t('credits.recent_transactions', 'Giao dịch gần đây')}</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-4">
                      <Skeleton className="w-10 h-10 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="h-6 w-16" />
                    </div>
                  ))}
                </div>
              ) : transactions.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <TrendingUp className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>{t('credits.no_transactions', 'Chưa có giao dịch nào')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex items-center gap-4 p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                    >
                      <div className={`p-2 rounded-full ${
                        transaction.amount > 0 
                          ? 'bg-green-500/10 text-green-500' 
                          : 'bg-red-500/10 text-red-500'
                      }`}>
                        {transaction.amount > 0 ? (
                          <ArrowUpRight className="w-5 h-5" />
                        ) : (
                          <ArrowDownRight className="w-5 h-5" />
                        )}
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-medium">
                            {transaction.description || getTransactionTypeLabel(transaction.transaction_type)}
                          </p>
                          <Badge 
                            variant="outline" 
                            className={getTransactionColor(transaction.transaction_type)}
                          >
                            {getTransactionTypeLabel(transaction.transaction_type)}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(transaction.created_at), 'dd/MM/yyyy HH:mm')}
                        </p>
                      </div>
                      
                      <div className={`text-lg font-bold ${
                        transaction.amount > 0 ? 'text-green-500' : 'text-red-500'
                      }`}>
                        {transaction.amount > 0 ? '+' : ''}{transaction.amount}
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
