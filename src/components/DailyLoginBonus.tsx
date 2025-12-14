import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Gift, Flame, Check, Coins } from 'lucide-react';
import confetti from 'canvas-confetti';

interface DailyLoginBonusProps {
  onClaim?: () => void;
}

const STREAK_REWARDS = [
  { day: 1, credits: 1 },
  { day: 2, credits: 1 },
  { day: 3, credits: 2 },
  { day: 4, credits: 2 },
  { day: 5, credits: 3 },
  { day: 6, credits: 3 },
  { day: 7, credits: 5 },
];

export const DailyLoginBonus = ({ onClaim }: DailyLoginBonusProps) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [streakDays, setStreakDays] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      checkClaimStatus();
    }
  }, [user]);

  const checkClaimStatus = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const [claimResult, xpResult] = await Promise.all([
        supabase
          .from('daily_login_bonus')
          .select('*')
          .eq('user_id', user?.id)
          .eq('claim_date', today)
          .maybeSingle(),
        supabase
          .from('user_xp')
          .select('streak_days')
          .eq('user_id', user?.id)
          .maybeSingle()
      ]);

      setClaimed(!!claimResult.data);
      setStreakDays(xpResult.data?.streak_days || 0);
    } catch (error) {
      console.error('Error checking claim status:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClaim = async () => {
    if (!user || claimed) return;
    
    setClaiming(true);
    try {
      const { data, error } = await supabase.rpc('claim_daily_login_bonus', {
        _user_id: user.id
      });

      if (error) throw error;

      const result = data as { success: boolean; credits_earned: number; streak_days: number };

      if (result.success) {
        setClaimed(true);
        setStreakDays(result.streak_days);
        
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 }
        });

        toast.success(
          language === 'vi' 
            ? `Nhận thành công ${result.credits_earned} credits!` 
            : `Claimed ${result.credits_earned} credits!`
        );
        
        onClaim?.();
      }
    } catch (error: any) {
      console.error('Error claiming bonus:', error);
      toast.error(language === 'vi' ? 'Không thể nhận thưởng' : 'Failed to claim bonus');
    } finally {
      setClaiming(false);
    }
  };

  const getCurrentStreakDay = () => {
    return Math.min(streakDays, 7);
  };

  const getNextReward = () => {
    const currentDay = getCurrentStreakDay();
    return STREAK_REWARDS.find(r => r.day === currentDay)?.credits || 1;
  };

  if (loading) {
    return (
      <Card className="animate-pulse">
        <CardContent className="p-4">
          <div className="h-24 bg-muted rounded" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            <h3 className="font-semibold">
              {language === 'vi' ? 'Phần thưởng hàng ngày' : 'Daily Bonus'}
            </h3>
          </div>
          <div className="flex items-center gap-1 text-sm text-orange-600">
            <Flame className="h-4 w-4" />
            <span>{streakDays} {language === 'vi' ? 'ngày' : 'days'}</span>
          </div>
        </div>

        {/* Streak Progress */}
        <div className="flex gap-1 mb-4">
          {STREAK_REWARDS.map((reward, idx) => {
            const isCompleted = streakDays > idx;
            const isCurrent = streakDays === idx + 1 || (streakDays === 0 && idx === 0);
            
            return (
              <div
                key={reward.day}
                className={`flex-1 flex flex-col items-center p-2 rounded-lg transition-all ${
                  isCompleted 
                    ? 'bg-primary/20 border border-primary/40' 
                    : isCurrent 
                      ? 'bg-primary/10 border-2 border-primary ring-2 ring-primary/20'
                      : 'bg-muted/50 border border-border'
                }`}
              >
                <span className="text-xs text-muted-foreground mb-1">
                  {language === 'vi' ? `Ngày ${reward.day}` : `Day ${reward.day}`}
                </span>
                <div className={`flex items-center gap-0.5 font-bold ${
                  isCompleted ? 'text-primary' : isCurrent ? 'text-primary' : 'text-muted-foreground'
                }`}>
                  {isCompleted ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <>
                      <Coins className="h-3 w-3" />
                      <span className="text-sm">{reward.credits}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Claim Button */}
        <Button
          onClick={handleClaim}
          disabled={claimed || claiming}
          className="w-full"
          variant={claimed ? 'outline' : 'default'}
        >
          {claiming ? (
            <span className="flex items-center gap-2">
              <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full" />
              {language === 'vi' ? 'Đang nhận...' : 'Claiming...'}
            </span>
          ) : claimed ? (
            <span className="flex items-center gap-2 text-muted-foreground">
              <Check className="h-4 w-4" />
              {language === 'vi' ? 'Đã nhận hôm nay' : 'Claimed today'}
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Gift className="h-4 w-4" />
              {language === 'vi' 
                ? `Nhận ${getNextReward()} credits` 
                : `Claim ${getNextReward()} credits`}
            </span>
          )}
        </Button>

        {streakDays >= 7 && (
          <p className="text-xs text-center text-muted-foreground mt-2">
            🎉 {language === 'vi' ? 'Bạn đang ở streak tối đa!' : 'Max streak bonus!'}
          </p>
        )}
      </CardContent>
    </Card>
  );
};