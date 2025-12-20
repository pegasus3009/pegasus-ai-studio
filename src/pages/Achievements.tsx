import { Header } from '@/components/Header';
import { PageBreadcrumb } from '@/components/PageBreadcrumb';
import { useLanguage } from '@/contexts/LanguageContext';
import { useGamification } from '@/hooks/useGamification';
import { useAuth } from '@/hooks/useAuth';
import { DailyQuests } from '@/components/DailyQuests';
import { BadgesGrid } from '@/components/BadgesGrid';
import { BadgeUnlockDialog } from '@/components/BadgeUnlockDialog';
import { XPLeaderboard } from '@/components/XPLeaderboard';
import { MilestonesProgress } from '@/components/MilestonesProgress';
import { DailyLoginBonus } from '@/components/DailyLoginBonus';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, Flame, Star, Zap, Target, TrendingUp, Crown, Award, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

export default function Achievements() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const {
    userXP,
    badges,
    userBadges,
    quests,
    questProgress,
    loading,
    newBadgeUnlocked,
    claimQuestReward,
    dismissBadgeNotification,
    getXPProgress
  } = useGamification();

  const [userStats, setUserStats] = useState({
    images_created: 0,
    total_xp: 0,
    current_level: 1,
    login_streak: 0,
    referrals: 0
  });

  useEffect(() => {
    if (user) {
      const loadStats = async () => {
        const [imagesResult, referralsResult] = await Promise.all([
          supabase
            .from('processed_images')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id),
          supabase
            .from('referrals')
            .select('*', { count: 'exact', head: true })
            .eq('referrer_id', user.id)
            .eq('status', 'completed')
        ]);
        
        setUserStats({
          images_created: imagesResult.count || 0,
          total_xp: userXP?.total_xp || 0,
          current_level: userXP?.current_level || 1,
          login_streak: userXP?.streak_days || 0,
          referrals: referralsResult.count || 0
        });
      };
      loadStats();
    }
  }, [user, userXP]);

  const xpProgress = getXPProgress();

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-8">
          <div className="text-center py-16">
            <div className="relative inline-block mb-6">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center animate-pulse">
                <Trophy className="w-12 h-12 text-primary" />
              </div>
              <div className="absolute inset-0 rounded-full border-4 border-primary/20 animate-ping" />
              <Sparkles className="absolute -top-2 -right-2 w-6 h-6 text-yellow-500 animate-bounce" />
            </div>
            <h2 className="text-2xl font-bold mb-2">
              {language === 'vi' ? 'Đăng nhập để xem thành tựu' : 'Login to view achievements'}
            </h2>
            <p className="text-muted-foreground mb-6">
              {language === 'vi' 
                ? 'Hoàn thành nhiệm vụ, thu thập huy hiệu và kiếm XP!' 
                : 'Complete quests, collect badges and earn XP!'}
            </p>
            <Link to="/auth">
              <Button size="lg" className="gap-2 animate-pulse">
                <Zap className="w-4 h-4" />
                {language === 'vi' ? 'Đăng nhập ngay' : 'Login Now'}
              </Button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-6 space-y-6">
        <PageBreadcrumb />

        {/* Hero Section with animated background */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/10 via-background to-secondary/10 border p-6 md:p-8">
          {/* Animated particles */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-20 -right-20 w-60 h-60 bg-primary/10 rounded-full blur-3xl animate-pulse" />
            <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 bg-primary/40 rounded-full animate-float"
                style={{
                  left: `${10 + i * 12}%`,
                  top: `${20 + (i % 4) * 15}%`,
                  animationDelay: `${i * 0.3}s`,
                  animationDuration: `${3 + i * 0.5}s`,
                }}
              />
            ))}
          </div>

          <div className="relative z-10">
            {/* Title */}
            <div className="flex items-center gap-3 mb-6">
              <div className="relative">
                <div className="p-3 rounded-xl bg-gradient-to-br from-primary to-primary/80 shadow-lg shadow-primary/30">
                  <Trophy className="w-8 h-8 text-white" />
                </div>
                <div className="absolute inset-0 rounded-xl bg-primary/50 blur-xl -z-10 animate-pulse" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
                  {language === 'vi' ? 'Thành tích của bạn' : 'Your Achievements'}
                </h1>
                <p className="text-muted-foreground text-sm">
                  {language === 'vi' 
                    ? 'Theo dõi tiến trình và mở khóa phần thưởng'
                    : 'Track progress and unlock rewards'}
                </p>
              </div>
            </div>

            {/* Level & XP Progress */}
            <Card className="bg-card/50 backdrop-blur-sm border-primary/20 overflow-hidden">
              <CardContent className="p-6">
                {loading ? (
                  <Skeleton className="h-32" />
                ) : (
                  <div className="flex flex-col md:flex-row md:items-center gap-6">
                    {/* Level Badge */}
                    <div className="relative flex-shrink-0 mx-auto md:mx-0">
                      <div className="w-28 h-28 rounded-full bg-gradient-to-br from-primary via-primary/80 to-primary/60 flex items-center justify-center shadow-2xl shadow-primary/40">
                        <div className="text-center">
                          <Crown className="w-6 h-6 text-white/80 mx-auto mb-1" />
                          <span className="text-4xl font-bold text-white">
                            {userXP?.current_level || 1}
                          </span>
                        </div>
                      </div>
                      {/* Rotating ring */}
                      <div className="absolute inset-0 rounded-full border-4 border-primary/30 border-t-primary animate-spin-slow" />
                      {/* Outer glow ring */}
                      <div className="absolute -inset-2 rounded-full border-2 border-primary/20 animate-pulse" />
                      {/* Sparkles */}
                      <Sparkles className="absolute -top-1 -right-1 w-5 h-5 text-yellow-400 animate-bounce" />
                      <Star className="absolute -bottom-1 -left-1 w-4 h-4 text-yellow-500 animate-pulse fill-yellow-500" />
                    </div>

                    {/* Progress Info */}
                    <div className="flex-1 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xl font-bold">
                            {language === 'vi' ? 'Cấp ' : 'Level '}{userXP?.current_level || 1}
                          </span>
                          <span className="text-muted-foreground ml-2 text-sm">
                            → {language === 'vi' ? 'Cấp ' : 'Level '}{(userXP?.current_level || 1) + 1}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-primary font-semibold">
                          <Zap className="w-5 h-5" />
                          {xpProgress.current.toLocaleString()} / {xpProgress.required.toLocaleString()} XP
                        </div>
                      </div>

                      <div className="relative">
                        <Progress value={xpProgress.percentage} className="h-4 bg-muted/50" />
                        {/* Shimmer effect */}
                        <div 
                          className="absolute top-0 left-0 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer rounded-full"
                          style={{ width: `${xpProgress.percentage}%` }}
                        />
                        {/* Percentage indicator */}
                        <div 
                          className="absolute top-1/2 -translate-y-1/2 text-[10px] font-bold text-primary-foreground"
                          style={{ left: `max(${xpProgress.percentage / 2}%, 20px)` }}
                        >
                          {Math.round(xpProgress.percentage)}%
                        </div>
                      </div>

                      {/* Quick stats */}
                      <div className="flex flex-wrap items-center gap-4 text-sm">
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-yellow-500/10 text-yellow-600 dark:text-yellow-400">
                          <Star className="w-4 h-4 fill-current" />
                          <span className="font-medium">{(userXP?.total_xp || 0).toLocaleString()} {language === 'vi' ? 'tổng XP' : 'Total XP'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400">
                          <Flame className="w-4 h-4" />
                          <span className="font-medium">{userXP?.streak_days || 0} {language === 'vi' ? 'ngày' : 'days'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
                          <Award className="w-4 h-4" />
                          <span className="font-medium">{userBadges.length} {language === 'vi' ? 'huy hiệu' : 'badges'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Stats Summary with animation */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: Trophy, value: userBadges.length, label: language === 'vi' ? 'Huy hiệu' : 'Badges', color: 'from-amber-500 to-orange-500', glow: 'shadow-amber-500/20' },
            { icon: Target, value: questProgress.filter(p => p.is_completed).length, label: language === 'vi' ? 'Nhiệm vụ xong' : 'Quests Done', color: 'from-green-500 to-emerald-500', glow: 'shadow-green-500/20' },
            { icon: TrendingUp, value: `${Math.round(xpProgress.percentage)}%`, label: language === 'vi' ? 'Tiến độ level' : 'Level Progress', color: 'from-blue-500 to-cyan-500', glow: 'shadow-blue-500/20' },
            { icon: Star, value: badges.length - userBadges.length, label: language === 'vi' ? 'Còn lại' : 'Remaining', color: 'from-purple-500 to-violet-500', glow: 'shadow-purple-500/20' },
          ].map((stat, index) => {
            const IconComponent = stat.icon;
            return (
              <Card 
                key={stat.label} 
                className={cn(
                  "group relative overflow-hidden transition-all duration-500 hover:scale-105 hover:shadow-xl",
                  stat.glow
                )}
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <CardContent className="pt-4 text-center relative z-10">
                  <div className={cn(
                    "w-12 h-12 mx-auto rounded-xl flex items-center justify-center mb-2 transition-transform group-hover:scale-110",
                    `bg-gradient-to-br ${stat.color}`
                  )}>
                    <IconComponent className="w-6 h-6 text-white" />
                  </div>
                  <p className="text-3xl font-bold">{stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </CardContent>
                {/* Hover glow effect */}
                <div className={cn(
                  "absolute inset-0 opacity-0 group-hover:opacity-20 transition-opacity blur-xl",
                  `bg-gradient-to-br ${stat.color}`
                )} />
              </Card>
            );
          })}
        </div>

        {/* Daily Login Bonus */}
        <DailyLoginBonus />

        {/* Main Content Tabs */}
        <Tabs defaultValue="milestones" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 max-w-2xl h-auto p-1 bg-muted/50">
            {[
              { value: 'milestones', icon: Award, label: language === 'vi' ? 'Mốc' : 'Milestones' },
              { value: 'quests', icon: Target, label: language === 'vi' ? 'Nhiệm vụ' : 'Quests' },
              { value: 'badges', icon: Trophy, label: language === 'vi' ? 'Huy hiệu' : 'Badges' },
              { value: 'leaderboard', icon: Crown, label: language === 'vi' ? 'Xếp hạng' : 'Rank' },
            ].map((tab) => {
              const IconComponent = tab.icon;
              return (
                <TabsTrigger 
                  key={tab.value}
                  value={tab.value} 
                  className="flex items-center gap-2 py-3 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all"
                >
                  <IconComponent className="w-4 h-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          <TabsContent value="milestones" className="animate-fade-in">
            <MilestonesProgress
              badges={badges}
              userBadges={userBadges}
              userStats={userStats}
              loading={loading}
            />
          </TabsContent>

          <TabsContent value="quests" className="animate-fade-in">
            <DailyQuests 
              quests={quests}
              questProgress={questProgress}
              onClaimReward={claimQuestReward}
              loading={loading}
            />
          </TabsContent>

          <TabsContent value="badges" className="animate-fade-in">
            <BadgesGrid 
              badges={badges}
              userBadges={userBadges}
              loading={loading}
            />
          </TabsContent>

          <TabsContent value="leaderboard" className="animate-fade-in">
            <XPLeaderboard />
          </TabsContent>
        </Tabs>

        {/* Badge Unlock Dialog */}
        <BadgeUnlockDialog 
          badge={newBadgeUnlocked}
          onClose={dismissBadgeNotification}
        />
      </main>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); opacity: 0.6; }
          50% { transform: translateY(-15px) rotate(180deg); opacity: 1; }
        }
        .animate-float {
          animation: float 4s ease-in-out infinite;
        }
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 10s linear infinite;
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        .animate-shimmer {
          animation: shimmer 2.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
