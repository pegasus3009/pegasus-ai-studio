import { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trophy, Medal, Award, Crown, Star, Zap, Gift, Calendar, TrendingUp, Flame, Sparkles, Clock } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  total_xp: number;
  xp_earned_this_week?: number;
  xp_earned_this_month?: number;
  current_level: number;
  badge_count: number;
  rank: number;
  streak_days?: number;
}

interface WeeklyHistory {
  id: string;
  week_start: string;
  week_end: string;
  user_id: string;
  rank: number;
  xp_earned_this_week: number;
  reward_xp: number;
  reward_credits: number;
}

const WEEKLY_REWARDS = [
  { rank: 1, xp: 500, credits: 50, icon: '👑' },
  { rank: 2, xp: 300, credits: 30, icon: '🥈' },
  { rank: 3, xp: 200, credits: 20, icon: '🥉' },
  { rank: 4, xp: 100, credits: 10, icon: '🏅' },
  { rank: 5, xp: 100, credits: 10, icon: '🏅' },
  { rank: '6-10', xp: 50, credits: 5, icon: '⭐' },
];

const MONTHLY_REWARDS = [
  { rank: 1, xp: 2000, credits: 200, icon: '👑' },
  { rank: 2, xp: 1200, credits: 120, icon: '🥈' },
  { rank: 3, xp: 800, credits: 80, icon: '🥉' },
  { rank: 4, xp: 400, credits: 40, icon: '🏅' },
  { rank: 5, xp: 400, credits: 40, icon: '🏅' },
  { rank: '6-10', xp: 200, credits: 20, icon: '⭐' },
];

export function XPLeaderboard() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [allTimeLeaderboard, setAllTimeLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [weeklyLeaderboard, setWeeklyLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [monthlyLeaderboard, setMonthlyLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myHistory, setMyHistory] = useState<WeeklyHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('weekly');

  useEffect(() => {
    const loadData = async () => {
      try {
        // Load all leaderboards in parallel
        const [allTimeResult, weeklyResult, monthlyResult] = await Promise.all([
          supabase.rpc('get_xp_leaderboard', { _limit: 10 }),
          supabase.rpc('get_weekly_leaderboard', { _limit: 10 }),
          // For monthly, we'll use weekly for now or create new RPC
          supabase.rpc('get_weekly_leaderboard', { _limit: 10 })
        ]);

        setAllTimeLeaderboard(allTimeResult.data || []);
        setWeeklyLeaderboard(weeklyResult.data || []);
        setMonthlyLeaderboard(monthlyResult.data || []);

        // Load user's history if logged in
        if (user?.id) {
          const { data: history } = await supabase
            .from('weekly_leaderboard_history')
            .select('*')
            .eq('user_id', user.id)
            .order('week_end', { ascending: false })
            .limit(5);
          setMyHistory(history || []);
        }
      } catch (error) {
        console.error('Error loading leaderboard:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user?.id]);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return (
          <div className="relative">
            <Crown className="w-6 h-6 text-yellow-500 animate-pulse" />
            <Sparkles className="absolute -top-1 -right-1 w-3 h-3 text-yellow-400" />
          </div>
        );
      case 2:
        return <Medal className="w-6 h-6 text-gray-400" />;
      case 3:
        return <Award className="w-6 h-6 text-amber-600" />;
      default:
        return (
          <span className="w-6 h-6 flex items-center justify-center text-sm font-bold text-muted-foreground bg-muted rounded-full">
            {rank}
          </span>
        );
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-100 via-amber-50 to-yellow-100 dark:from-yellow-950/50 dark:via-amber-950/30 dark:to-yellow-950/50 border-2 border-yellow-400 shadow-lg shadow-yellow-500/20';
      case 2:
        return 'bg-gradient-to-r from-gray-100 via-slate-50 to-gray-100 dark:from-gray-900/50 dark:via-slate-900/30 dark:to-gray-900/50 border-2 border-gray-400 shadow-lg shadow-gray-500/10';
      case 3:
        return 'bg-gradient-to-r from-orange-100 via-amber-50 to-orange-100 dark:from-orange-950/50 dark:via-amber-950/30 dark:to-orange-950/50 border-2 border-amber-500 shadow-lg shadow-amber-500/10';
      default:
        return 'bg-card border border-border hover:border-primary/50 transition-all';
    }
  };

  const renderLeaderboardEntry = (entry: LeaderboardEntry, showWeeklyXP: boolean = false, showMonthlyXP: boolean = false) => {
    const isCurrentUser = user?.id === entry.user_id;
    
    return (
      <div
        key={entry.user_id}
        className={`flex items-center gap-3 p-4 rounded-xl transition-all duration-300 ${getRankStyle(entry.rank)} ${
          isCurrentUser ? 'ring-2 ring-primary ring-offset-2 scale-[1.02]' : 'hover:scale-[1.01]'
        }`}
      >
        {/* Rank with animation for top 3 */}
        <div className={`flex-shrink-0 w-10 flex justify-center ${entry.rank <= 3 ? 'animate-bounce' : ''}`}
          style={{ animationDuration: '3s' }}>
          {getRankIcon(entry.rank)}
        </div>

        {/* Avatar with glow for top 3 */}
        <div className="relative">
          <Avatar className={`h-12 w-12 flex-shrink-0 ${entry.rank === 1 ? 'ring-2 ring-yellow-500 ring-offset-1' : entry.rank === 2 ? 'ring-2 ring-gray-400 ring-offset-1' : entry.rank === 3 ? 'ring-2 ring-amber-600 ring-offset-1' : ''}`}>
            <AvatarImage src={entry.avatar_url || ''} alt={entry.display_name} />
            <AvatarFallback className="bg-gradient-to-br from-primary to-primary/60 text-primary-foreground font-bold">
              {entry.display_name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </div>

        {/* User info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className={`font-semibold truncate ${entry.rank === 1 ? 'text-yellow-700 dark:text-yellow-400' : ''}`}>
              {entry.display_name}
              {isCurrentUser && (
                <span className="text-xs text-primary ml-1 font-normal">
                  ({language === 'vi' ? 'Bạn' : 'You'})
                </span>
              )}
            </p>
            {entry.rank === 1 && (
              <span className="text-xs">👑</span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
            <span className="flex items-center gap-1">
              <Star className="w-3 h-3 text-yellow-500" />
              Lv.{entry.current_level}
            </span>
            <span className="flex items-center gap-1">
              <Trophy className="w-3 h-3 text-primary" />
              {entry.badge_count}
            </span>
            {entry.streak_days && entry.streak_days > 0 && (
              <span className="flex items-center gap-1">
                <Flame className="w-3 h-3 text-orange-500" />
                {entry.streak_days}
              </span>
            )}
          </div>
        </div>

        {/* XP Badge */}
        <Badge 
          variant="secondary" 
          className={`flex-shrink-0 px-3 py-1.5 text-sm font-bold ${
            entry.rank === 1 
              ? 'bg-gradient-to-r from-yellow-500 to-amber-500 text-white border-0 shadow-lg' 
              : entry.rank === 2
                ? 'bg-gradient-to-r from-gray-400 to-slate-400 text-white border-0 shadow-md'
                : entry.rank === 3
                  ? 'bg-gradient-to-r from-amber-600 to-orange-600 text-white border-0 shadow-md'
                  : 'bg-gradient-to-r from-primary/10 to-primary/5 text-primary'
          }`}
        >
          <Zap className="w-4 h-4 mr-1" />
          {showMonthlyXP && entry.xp_earned_this_month !== undefined
            ? `+${entry.xp_earned_this_month.toLocaleString()}`
            : showWeeklyXP && entry.xp_earned_this_week !== undefined
              ? `+${entry.xp_earned_this_week.toLocaleString()}`
              : entry.total_xp.toLocaleString()
          }
        </Badge>
      </div>
    );
  };

  const renderRewardsTable = (rewards: typeof WEEKLY_REWARDS, title: string) => (
    <div className="rounded-xl border-2 overflow-hidden">
      <div className="bg-gradient-to-r from-primary/10 to-amber-500/10 px-4 py-3">
        <h4 className="font-semibold flex items-center gap-2">
          <Gift className="w-4 h-4 text-primary" />
          {title}
        </h4>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr>
            <th className="px-4 py-3 text-left font-medium">
              {language === 'vi' ? 'Hạng' : 'Rank'}
            </th>
            <th className="px-4 py-3 text-center font-medium">XP</th>
            <th className="px-4 py-3 text-center font-medium">Credits</th>
          </tr>
        </thead>
        <tbody>
          {rewards.map((reward, i) => (
            <tr key={i} className={`${i < 3 ? getRankStyle(i + 1) : 'bg-card'} border-t`}>
              <td className="px-4 py-3 flex items-center gap-3">
                <span className="text-xl">{reward.icon}</span>
                <span className="font-medium">
                  {typeof reward.rank === 'number' ? `#${reward.rank}` : reward.rank}
                </span>
              </td>
              <td className="px-4 py-3 text-center">
                <Badge variant="outline" className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-300">
                  <Zap className="w-3 h-3 mr-1" />
                  +{reward.xp}
                </Badge>
              </td>
              <td className="px-4 py-3 text-center">
                <Badge variant="outline" className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-300">
                  💎 +{reward.credits}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  if (loading) {
    return (
      <Card className="border-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="w-6 h-6 text-yellow-500" />
            {language === 'vi' ? 'Bảng xếp hạng' : 'Leaderboard'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-2 overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-yellow-500/10 via-amber-500/10 to-orange-500/10">
        <CardTitle className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-yellow-500 to-amber-500 text-white shadow-lg">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <span>{language === 'vi' ? 'Bảng xếp hạng' : 'Leaderboard'}</span>
            <p className="text-sm font-normal text-muted-foreground mt-0.5">
              {language === 'vi' ? 'Cạnh tranh và nhận thưởng!' : 'Compete and earn rewards!'}
            </p>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 h-12">
            <TabsTrigger value="weekly" className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'vi' ? 'Tuần' : 'Week'}</span>
            </TabsTrigger>
            <TabsTrigger value="monthly" className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Flame className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'vi' ? 'Tháng' : 'Month'}</span>
            </TabsTrigger>
            <TabsTrigger value="alltime" className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <TrendingUp className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'vi' ? 'Tất cả' : 'All'}</span>
            </TabsTrigger>
            <TabsTrigger value="rewards" className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
              <Gift className="w-4 h-4" />
              <span className="hidden sm:inline">{language === 'vi' ? 'Thưởng' : 'Rewards'}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="weekly" className="space-y-3 mt-4">
            {weeklyLeaderboard.length === 0 ? (
              <div className="text-center py-12">
                <Calendar className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground font-medium">
                  {language === 'vi' 
                    ? 'Chưa có hoạt động tuần này' 
                    : 'No activity this week'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {language === 'vi' ? 'Hãy bắt đầu kiếm XP!' : 'Start earning XP!'}
                </p>
              </div>
            ) : (
              weeklyLeaderboard.map((entry) => renderLeaderboardEntry(entry, true, false))
            )}
            
            <p className="text-xs text-center text-muted-foreground pt-2 flex items-center justify-center gap-1">
              <Clock className="w-3 h-3" />
              {language === 'vi' 
                ? 'Reset vào 00:00 Chủ Nhật' 
                : 'Resets Sunday 00:00'}
            </p>
          </TabsContent>

          <TabsContent value="monthly" className="space-y-3 mt-4">
            {monthlyLeaderboard.length === 0 ? (
              <div className="text-center py-12">
                <Flame className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground font-medium">
                  {language === 'vi' 
                    ? 'Chưa có hoạt động tháng này' 
                    : 'No activity this month'}
                </p>
              </div>
            ) : (
              monthlyLeaderboard.map((entry) => renderLeaderboardEntry(entry, false, true))
            )}
            
            <p className="text-xs text-center text-muted-foreground pt-2 flex items-center justify-center gap-1">
              <Clock className="w-3 h-3" />
              {language === 'vi' 
                ? 'Reset vào ngày 1 hàng tháng' 
                : 'Resets on the 1st of each month'}
            </p>
          </TabsContent>

          <TabsContent value="alltime" className="space-y-3 mt-4">
            {allTimeLeaderboard.length === 0 ? (
              <p className="text-center text-muted-foreground py-12">
                {language === 'vi' ? 'Chưa có dữ liệu' : 'No data yet'}
              </p>
            ) : (
              allTimeLeaderboard.map((entry) => renderLeaderboardEntry(entry, false, false))
            )}
          </TabsContent>

          <TabsContent value="rewards" className="mt-4 space-y-6">
            {/* Weekly Rewards */}
            {renderRewardsTable(WEEKLY_REWARDS, language === 'vi' ? 'Phần thưởng hàng tuần' : 'Weekly Rewards')}
            
            {/* Monthly Rewards */}
            {renderRewardsTable(MONTHLY_REWARDS, language === 'vi' ? 'Phần thưởng hàng tháng' : 'Monthly Rewards')}

            {/* User's history */}
            {myHistory.length > 0 && (
              <div className="rounded-xl border-2 overflow-hidden">
                <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 px-4 py-3">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-purple-500" />
                    {language === 'vi' ? 'Lịch sử của bạn' : 'Your History'}
                  </h4>
                </div>
                <div className="p-3 space-y-2">
                  {myHistory.map((h) => (
                    <div key={h.id} className={`flex items-center justify-between p-3 rounded-lg ${getRankStyle(h.rank)} text-sm`}>
                      <div className="flex items-center gap-3">
                        {getRankIcon(h.rank)}
                        <div>
                          <span className="font-medium">#{h.rank}</span>
                          <span className="text-muted-foreground ml-2 text-xs">
                            {new Date(h.week_start).toLocaleDateString()} - {new Date(h.week_end).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs bg-amber-50 dark:bg-amber-900/20">
                          +{h.reward_xp} XP
                        </Badge>
                        <Badge variant="outline" className="text-xs bg-green-50 dark:bg-green-900/20">
                          +{h.reward_credits} 💎
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
