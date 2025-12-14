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
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, Flame, Star, Zap, Target, TrendingUp, Crown, Award } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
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
            <Trophy className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-2xl font-bold mb-2">
              {language === 'vi' ? 'Đăng nhập để xem thành tựu' : 'Login to view achievements'}
            </h2>
            <p className="text-muted-foreground mb-6">
              {language === 'vi' 
                ? 'Hoàn thành nhiệm vụ, thu thập huy hiệu và kiếm XP!' 
                : 'Complete quests, collect badges and earn XP!'}
            </p>
            <Link to="/auth">
              <Button size="lg">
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
      <main className="container mx-auto px-4 py-6">
        <PageBreadcrumb />

        {/* XP & Level Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Level Card */}
          <Card className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border-primary/20">
            <CardContent className="pt-6">
              {loading ? (
                <Skeleton className="h-24" />
              ) : (
                <div className="text-center">
                  <div className="relative inline-block mb-2">
                    <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center shadow-lg">
                      <span className="text-3xl font-bold text-primary-foreground">
                        {userXP?.current_level || 1}
                      </span>
                    </div>
                    <Star className="absolute -top-1 -right-1 w-6 h-6 text-yellow-500 fill-yellow-500" />
                  </div>
                  <h3 className="font-semibold text-lg">Level {userXP?.current_level || 1}</h3>
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>{xpProgress.current} XP</span>
                      <span>{xpProgress.required} XP</span>
                    </div>
                    <Progress value={xpProgress.percentage} className="h-2" />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Total XP Card */}
          <Card>
            <CardContent className="pt-6">
              {loading ? (
                <Skeleton className="h-24" />
              ) : (
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-2">
                    <Zap className="w-8 h-8 text-amber-600" />
                  </div>
                  <h3 className="text-2xl font-bold text-amber-600">
                    {userXP?.total_xp || 0}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {language === 'vi' ? 'Tổng XP' : 'Total XP'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Streak Card */}
          <Card>
            <CardContent className="pt-6">
              {loading ? (
                <Skeleton className="h-24" />
              ) : (
                <div className="text-center">
                  <div className="w-16 h-16 mx-auto rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mb-2">
                    <Flame className="w-8 h-8 text-orange-600" />
                  </div>
                  <h3 className="text-2xl font-bold text-orange-600">
                    {userXP?.streak_days || 0}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {language === 'vi' ? 'Ngày liên tiếp' : 'Day Streak'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-4 text-center">
              <Trophy className="w-6 h-6 mx-auto text-primary mb-1" />
              <p className="text-2xl font-bold">{userBadges.length}</p>
              <p className="text-xs text-muted-foreground">
                {language === 'vi' ? 'Huy hiệu' : 'Badges'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 text-center">
              <Target className="w-6 h-6 mx-auto text-green-600 mb-1" />
              <p className="text-2xl font-bold">
                {questProgress.filter(p => p.is_completed).length}
              </p>
              <p className="text-xs text-muted-foreground">
                {language === 'vi' ? 'Nhiệm vụ hoàn thành' : 'Quests Completed'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 text-center">
              <TrendingUp className="w-6 h-6 mx-auto text-blue-600 mb-1" />
              <p className="text-2xl font-bold">
                {Math.round(xpProgress.percentage)}%
              </p>
              <p className="text-xs text-muted-foreground">
                {language === 'vi' ? 'Tiến độ level' : 'Level Progress'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 text-center">
              <Star className="w-6 h-6 mx-auto text-yellow-500 mb-1" />
              <p className="text-2xl font-bold">{badges.length - userBadges.length}</p>
              <p className="text-xs text-muted-foreground">
                {language === 'vi' ? 'Huy hiệu còn lại' : 'Badges Remaining'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="milestones" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 max-w-2xl">
            <TabsTrigger value="milestones" className="flex items-center gap-2">
              <Award className="w-4 h-4" />
              {language === 'vi' ? 'Mốc' : 'Milestones'}
            </TabsTrigger>
            <TabsTrigger value="quests" className="flex items-center gap-2">
              <Target className="w-4 h-4" />
              {language === 'vi' ? 'Nhiệm vụ' : 'Quests'}
            </TabsTrigger>
            <TabsTrigger value="badges" className="flex items-center gap-2">
              <Trophy className="w-4 h-4" />
              {language === 'vi' ? 'Huy hiệu' : 'Badges'}
            </TabsTrigger>
            <TabsTrigger value="leaderboard" className="flex items-center gap-2">
              <Crown className="w-4 h-4" />
              {language === 'vi' ? 'Xếp hạng' : 'Rank'}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="milestones">
            <MilestonesProgress
              badges={badges}
              userBadges={userBadges}
              userStats={userStats}
              loading={loading}
            />
          </TabsContent>

          <TabsContent value="quests">
            <DailyQuests 
              quests={quests}
              questProgress={questProgress}
              onClaimReward={claimQuestReward}
              loading={loading}
            />
          </TabsContent>

          <TabsContent value="badges">
            <BadgesGrid 
              badges={badges}
              userBadges={userBadges}
              loading={loading}
            />
          </TabsContent>

          <TabsContent value="leaderboard">
            <XPLeaderboard />
          </TabsContent>
        </Tabs>

        {/* Badge Unlock Dialog */}
        <BadgeUnlockDialog 
          badge={newBadgeUnlocked}
          onClose={dismissBadgeNotification}
        />
      </main>
    </div>
  );
}
