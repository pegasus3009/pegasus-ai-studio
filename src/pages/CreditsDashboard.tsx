import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useCredits } from "@/hooks/useCredits";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Coins, TrendingUp, Gift, History } from "lucide-react";
import { toast } from "sonner";

export default function CreditsDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { credits, refetch } = useCredits();
  const { t } = useLanguage();
  const [canClaimDaily, setCanClaimDaily] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    checkDailyClaim();
  }, [user, navigate]);

  const checkDailyClaim = async () => {
    if (!user) return;
    
    setChecking(true);
    try {
      // Check if user already claimed today
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('daily_free_credits')
        .select('id')
        .eq('user_id', user.id)
        .eq('claim_date', today)
        .maybeSingle();
      
      if (error) {
        console.error('Error checking daily claim:', error);
        setCanClaimDaily(false);
      } else {
        // Can claim if no record exists for today
        setCanClaimDaily(!data);
      }
    } catch (error) {
      console.error('Error checking daily claim:', error);
      setCanClaimDaily(false);
    }
    setChecking(false);
  };

  const handleClaimDaily = async () => {
    if (!user || !canClaimDaily) return;
    
    setClaiming(true);
    try {
      const { data, error } = await supabase.rpc('claim_daily_credits', {
        _user_id: user.id
      });

      const result = data as { success?: boolean; credits_added?: number; message?: string } | null;

      if (error) {
        console.error('Error claiming daily credits:', error);
        toast.error(t('credits.claim_error', 'Không thể nhận credits. Vui lòng thử lại sau.'));
      } else if (result?.success) {
        toast.success(t('credits.claim_success', `Đã nhận ${result.credits_added} credits miễn phí!`));
        setCanClaimDaily(false);
        refetch();
      } else {
        toast.info(t('credits.already_claimed', 'Bạn đã nhận credits hôm nay rồi!'));
        setCanClaimDaily(false);
      }
    } catch (error) {
      console.error('Error claiming daily credits:', error);
      toast.error(t('credits.claim_error', 'Không thể nhận credits. Vui lòng thử lại sau.'));
    }
    setClaiming(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      <div className="container mx-auto px-4 pt-24 pb-12">
        <h1 className="text-3xl font-bold mb-8">{t('credits.dashboard', 'Credits Dashboard')}</h1>

        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Coins className="w-5 h-5" />
                {t('credits.current_balance', 'Số dư hiện tại')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-4xl font-bold text-primary">{credits.available_credits}</p>
              <p className="text-sm text-muted-foreground mt-2">
                {credits.used_credits} {t('credits.used', 'đã sử dụng')} / {credits.total_credits} {t('credits.total', 'tổng')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="w-5 h-5" />
                {t('credits.daily_free', 'Credits miễn phí hàng ngày')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleClaimDaily} 
                disabled={!canClaimDaily || claiming || checking}
                className="w-full"
              >
                {checking
                  ? t('credits.checking', 'Đang kiểm tra...')
                  : claiming 
                    ? t('credits.claiming', 'Đang nhận...') 
                    : canClaimDaily 
                      ? t('credits.claim_3', 'Nhận 3 credits')
                      : t('credits.claimed_today', 'Đã nhận hôm nay')
                }
              </Button>
              <p className="text-xs text-muted-foreground mt-2 text-center">
                {t('credits.daily_reset', 'Làm mới mỗi ngày lúc 00:00')}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                {t('credits.buy_more', 'Mua thêm')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Button onClick={() => navigate('/premium')} className="w-full">
                {t('credits.buy_credits', 'Mua Credits')}
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="w-5 h-5" />
              {t('credits.transaction_history', 'Lịch sử giao dịch')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={() => navigate('/transaction-history')} 
              variant="outline"
              className="w-full"
            >
              {t('credits.view_details', 'Xem chi tiết')}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
