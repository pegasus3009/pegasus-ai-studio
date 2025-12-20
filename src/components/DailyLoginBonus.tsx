import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Gift, Flame, Check, Coins, Sparkles, Star, Zap } from 'lucide-react';
import confetti from 'canvas-confetti';

interface DailyLoginBonusProps {
  onClaim?: () => void;
}

const STREAK_REWARDS = [
  { day: 1, credits: 1, xp: 10 },
  { day: 2, credits: 1, xp: 15 },
  { day: 3, credits: 2, xp: 20 },
  { day: 4, credits: 2, xp: 25 },
  { day: 5, credits: 3, xp: 30 },
  { day: 6, credits: 3, xp: 40 },
  { day: 7, credits: 5, xp: 50 },
];

export const DailyLoginBonus = ({ onClaim }: DailyLoginBonusProps) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [streakDays, setStreakDays] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showRewardAnimation, setShowRewardAnimation] = useState(false);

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

  const triggerCelebration = () => {
    // Multiple confetti bursts
    const end = Date.now() + 2000;
    
    const frame = () => {
      confetti({
        particleCount: 5,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.7 },
        colors: ['#FFD700', '#FFA500', '#FF6347', '#00FF00', '#00BFFF']
      });
      confetti({
        particleCount: 5,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.7 },
        colors: ['#FFD700', '#FFA500', '#FF6347', '#00FF00', '#00BFFF']
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };
    
    frame();
    
    // Star burst from center
    setTimeout(() => {
      confetti({
        particleCount: 100,
        spread: 100,
        origin: { y: 0.5 },
        colors: ['#FFD700', '#FFA500', '#FFFF00'],
        shapes: ['star']
      });
    }, 500);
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
        setShowRewardAnimation(true);
        
        triggerCelebration();

        toast.success(
          language === 'vi' 
            ? `🎉 Nhận thành công ${result.credits_earned} credits + XP!` 
            : `🎉 Claimed ${result.credits_earned} credits + XP!`
        );
        
        setTimeout(() => setShowRewardAnimation(false), 2000);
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
    const currentDay = claimed ? getCurrentStreakDay() : Math.min(getCurrentStreakDay() + 1, 7);
    return STREAK_REWARDS.find(r => r.day === currentDay) || STREAK_REWARDS[0];
  };

  if (loading) {
    return (
      <Card className="animate-pulse">
        <CardContent className="p-6">
          <div className="h-32 bg-muted rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  const nextReward = getNextReward();

  return (
    <Card className="overflow-hidden relative border-2 border-primary/20 bg-gradient-to-br from-primary/5 via-amber-500/5 to-orange-500/5">
      {/* Animated background glow */}
      <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/10 via-transparent to-orange-500/10 animate-pulse pointer-events-none" />
      
      {/* Sparkles decoration */}
      <div className="absolute top-2 right-2 text-yellow-500 animate-pulse">
        <Sparkles className="w-5 h-5" />
      </div>
      <div className="absolute bottom-2 left-2 text-orange-500 animate-pulse" style={{ animationDelay: '0.5s' }}>
        <Star className="w-4 h-4" />
      </div>

      <CardContent className="p-6 relative z-10">
        {/* Header with streak fire */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg ${!claimed ? 'animate-bounce' : ''}`}
              style={{ animationDuration: '2s' }}>
              <Gift className="h-6 w-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-lg">
                {language === 'vi' ? 'Điểm danh hàng ngày' : 'Daily Check-in'}
              </h3>
              <p className="text-sm text-muted-foreground">
                {language === 'vi' ? 'Nhận thưởng mỗi ngày!' : 'Claim rewards daily!'}
              </p>
            </div>
          </div>
          
          {/* Streak counter with flame animation */}
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full ${
            streakDays >= 7 
              ? 'bg-gradient-to-r from-red-500 to-orange-500' 
              : 'bg-gradient-to-r from-orange-400 to-amber-500'
          } text-white font-bold shadow-lg transform hover:scale-105 transition-transform`}>
            <Flame className={`h-5 w-5 ${streakDays >= 7 ? 'animate-pulse' : ''}`} />
            <span className="text-lg">{streakDays}</span>
            <span className="text-xs opacity-80">
              {language === 'vi' ? 'ngày' : 'days'}
            </span>
          </div>
        </div>

        {/* Streak Progress - Beautiful 7-day visualization */}
        <div className="grid grid-cols-7 gap-2 mb-6">
          {STREAK_REWARDS.map((reward, idx) => {
            const isCompleted = streakDays > idx;
            const isCurrent = (claimed && streakDays === idx + 1) || (!claimed && streakDays === idx);
            const isNext = !claimed && streakDays === idx;
            
            return (
              <div
                key={reward.day}
                className={`relative flex flex-col items-center p-2 rounded-xl transition-all duration-500 ${
                  isCompleted 
                    ? 'bg-gradient-to-br from-green-400 to-emerald-500 shadow-lg shadow-green-500/30' 
                    : isNext 
                      ? 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg shadow-amber-500/30 animate-pulse ring-2 ring-amber-300 ring-offset-2'
                      : 'bg-muted/50 border border-border/50'
                }`}
              >
                {/* Day number */}
                <span className={`text-[10px] font-medium mb-1 ${
                  isCompleted || isNext ? 'text-white' : 'text-muted-foreground'
                }`}>
                  {language === 'vi' ? `N${reward.day}` : `D${reward.day}`}
                </span>
                
                {/* Icon or check */}
                <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                  isCompleted 
                    ? 'bg-white/20' 
                    : isNext 
                      ? 'bg-white/20' 
                      : 'bg-muted'
                }`}>
                  {isCompleted ? (
                    <Check className={`h-4 w-4 text-white ${isCompleted ? 'animate-scale-in' : ''}`} />
                  ) : (
                    <div className={`flex items-center gap-0.5 ${isNext ? 'text-white' : 'text-muted-foreground'}`}>
                      <Coins className="h-3 w-3" />
                    </div>
                  )}
                </div>
                
                {/* Reward amount */}
                <span className={`text-xs font-bold mt-1 ${
                  isCompleted || isNext ? 'text-white' : 'text-muted-foreground'
                }`}>
                  +{reward.credits}
                </span>

                {/* Day 7 special indicator */}
                {reward.day === 7 && (
                  <div className="absolute -top-1 -right-1">
                    <Star className={`w-4 h-4 ${isCompleted ? 'text-yellow-300' : 'text-yellow-500'} fill-current`} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Claim Button with enhanced effects */}
        <Button
          onClick={handleClaim}
          disabled={claimed || claiming}
          className={`w-full h-14 text-lg font-bold transition-all duration-300 ${
            claimed 
              ? 'bg-muted text-muted-foreground' 
              : 'bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 hover:from-amber-600 hover:via-orange-600 hover:to-red-600 shadow-lg hover:shadow-xl hover:scale-[1.02] text-white'
          }`}
          variant={claimed ? 'outline' : 'default'}
        >
          {claiming ? (
            <span className="flex items-center gap-3">
              <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full" />
              {language === 'vi' ? 'Đang nhận...' : 'Claiming...'}
            </span>
          ) : claimed ? (
            <span className="flex items-center gap-2">
              <Check className="h-5 w-5 text-green-500" />
              {language === 'vi' ? 'Đã điểm danh hôm nay' : 'Checked in today'}
            </span>
          ) : (
            <span className="flex items-center gap-3">
              <Gift className="h-5 w-5" />
              {language === 'vi' 
                ? `Nhận ${nextReward.credits} Credits + ${nextReward.xp} XP` 
                : `Claim ${nextReward.credits} Credits + ${nextReward.xp} XP`}
              <Zap className="h-4 w-4 animate-pulse" />
            </span>
          )}
        </Button>

        {/* Max streak celebration */}
        {streakDays >= 7 && (
          <div className="mt-4 p-3 rounded-lg bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 text-center">
            <p className="text-sm font-medium flex items-center justify-center gap-2">
              <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
              <span className="bg-gradient-to-r from-yellow-600 to-orange-600 bg-clip-text text-transparent font-bold">
                {language === 'vi' ? 'Streak tối đa! Phần thưởng x2!' : 'Max streak! 2x rewards!'}
              </span>
              <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
            </p>
          </div>
        )}

        {/* Reward animation overlay */}
        {showRewardAnimation && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg z-20 animate-fade-in">
            <div className="text-center animate-scale-in">
              <div className="text-6xl mb-4">🎉</div>
              <div className="text-2xl font-bold text-white mb-2">
                +{nextReward.credits} Credits
              </div>
              <div className="text-lg text-amber-400">
                +{nextReward.xp} XP
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
