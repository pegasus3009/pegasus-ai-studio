import { Link } from "react-router-dom";
import { Coins, TrendingUp, Gift, Users, ArrowRight } from "lucide-react";
import { useCredits } from "@/hooks/useCredits";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const CreditsDropdown = () => {
  const { credits } = useCredits();
  const { t } = useLanguage();
  const { user } = useAuth();
  const [referralStats, setReferralStats] = useState({
    totalReferralBonus: 0,
    totalTopupBonus: 0
  });

  useEffect(() => {
    const fetchReferralStats = async () => {
      if (!user) return;

      const { data } = await supabase
        .from('referrals')
        .select('referral_bonus_granted, topup_bonus_granted')
        .eq('referrer_id', user.id);

      if (data) {
        const totalReferral = data.reduce((sum, r) => sum + (r.referral_bonus_granted || 0), 0);
        const totalTopup = data.reduce((sum, r) => sum + (r.topup_bonus_granted || 0), 0);
        setReferralStats({
          totalReferralBonus: totalReferral,
          totalTopupBonus: totalTopup
        });
      }
    };

    fetchReferralStats();
  }, [user]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Coins className="h-4 w-4" />
          {credits.available_credits}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-4">
        <div className="space-y-4">
          {/* Credit Balance */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                {t('credits.current_balance', 'Số dư hiện tại')}
              </span>
              <div className="flex items-center gap-1">
                <Coins className="h-4 w-4 text-primary" />
                <span className="text-2xl font-bold text-primary">
                  {credits.available_credits}
                </span>
              </div>
            </div>
            
            {/* Progress bar */}
            <div className="space-y-1">
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-primary transition-all"
                  style={{ 
                    width: `${credits.total_credits > 0 ? (credits.available_credits / credits.total_credits) * 100 : 0}%` 
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground text-right">
                {credits.used_credits} {t('credits.used', 'đã sử dụng')} / {credits.total_credits} {t('credits.total', 'tổng')}
              </p>
            </div>
          </div>

          <DropdownMenuSeparator />

          {/* Referral Stats */}
          {(referralStats.totalReferralBonus > 0 || referralStats.totalTopupBonus > 0) && (
            <>
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground uppercase">
                  {t('credits.from_referrals', 'Từ giới thiệu')}
                </p>
                
                {referralStats.totalReferralBonus > 0 && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-purple-500" />
                      <span className="text-sm">{t('credits.signup_bonus', 'Thưởng đăng ký')}</span>
                    </div>
                    <span className="text-sm font-semibold text-purple-500">
                      +{referralStats.totalReferralBonus}
                    </span>
                  </div>
                )}

                {referralStats.totalTopupBonus > 0 && (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-green-500" />
                      <span className="text-sm">{t('credits.topup_bonus_short', 'Thưởng nạp tiền')}</span>
                    </div>
                    <span className="text-sm font-semibold text-green-500">
                      +{referralStats.totalTopupBonus}
                    </span>
                  </div>
                )}
              </div>
              <DropdownMenuSeparator />
            </>
          )}

          {/* Quick Actions */}
          <div className="space-y-2">
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link to="/credits-dashboard" className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <Gift className="h-4 w-4" />
                  <span>{t('credits.daily_free', 'Credits miễn phí')}</span>
                </div>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild className="cursor-pointer">
              <Link to="/premium" className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4" />
                  <span>{t('credits.buy_more', 'Mua thêm')}</span>
                </div>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </DropdownMenuItem>

            <DropdownMenuItem asChild className="cursor-pointer">
              <Link to="/referral" className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  <span>{t('referral.earn_more', 'Giới thiệu bạn bè')}</span>
                </div>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </DropdownMenuItem>
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
