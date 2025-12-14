import { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trophy, Medal, Award, Crown, Star, Zap, Gift, Calendar, TrendingUp } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  total_xp: number;
  xp_earned_this_week?: number;
  current_level: number;
  badge_count: number;
  rank: number;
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
  { rank: 1, xp: 500, credits: 50 },
  { rank: 2, xp: 300, credits: 30 },
  { rank: 3, xp: 200, credits: 20 },
  { rank: 4, xp: 100, credits: 10 },
  { rank: 5, xp: 100, credits: 10 },
  { rank: '6-10', xp: 50, credits: 5 },
];

export function XPLeaderboard() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [allTimeLeaderboard, setAllTimeLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [weeklyLeaderboard, setWeeklyLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myHistory, setMyHistory] = useState<WeeklyHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('weekly');

  useEffect(() => {
    const loadData = async () => {
      try {
        // Load all-time leaderboard
        const { data: allTime } = await supabase.rpc('get_xp_leaderboard', { _limit: 10 });
        setAllTimeLeaderboard(allTime || []);

        // Load weekly leaderboard
        const { data: weekly } = await supabase.rpc('get_weekly_leaderboard', { _limit: 10 });
        setWeeklyLeaderboard(weekly || []);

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
        return <Crown className="w-5 h-5 text-yellow-500" />;
      case 2:
        return <Medal className="w-5 h-5 text-gray-400" />;
      case 3:
        return <Award className="w-5 h-5 text-amber-600" />;
      default:
        return <span className="w-5 h-5 flex items-center justify-center text-sm font-bold text-muted-foreground">{rank}</span>;
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1:
        return 'bg-gradient-to-r from-yellow-50 to-amber-50 dark:from-yellow-950/30 dark:to-amber-950/30 border-yellow-300 dark:border-yellow-700';
      case 2:
        return 'bg-gradient-to-r from-gray-50 to-slate-50 dark:from-gray-950/30 dark:to-slate-950/30 border-gray-300 dark:border-gray-700';
      case 3:
        return 'bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/30 border-orange-300 dark:border-orange-700';
      default:
        return 'bg-card border-border';
    }
  };

  const renderLeaderboardEntry = (entry: LeaderboardEntry, showWeeklyXP: boolean = false) => {
    const isCurrentUser = user?.id === entry.user_id;
    
    return (
      <div
        key={entry.user_id}
        className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${getRankStyle(entry.rank)} ${
          isCurrentUser ? 'ring-2 ring-primary ring-offset-2' : ''
        }`}
      >
        {/* Rank */}
        <div className="flex-shrink-0 w-8 flex justify-center">
          {getRankIcon(entry.rank)}
        </div>

        {/* Avatar */}
        <Avatar className="h-10 w-10 flex-shrink-0">
          <AvatarImage src={entry.avatar_url || ''} alt={entry.display_name} />
          <AvatarFallback className="bg-primary/10 text-primary">
            {entry.display_name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>

        {/* User info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-medium truncate">
              {entry.display_name}
              {isCurrentUser && (
                <span className="text-xs text-primary ml-1">
                  ({language === 'vi' ? 'Bạn' : 'You'})
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Star className="w-3 h-3" />
              Level {entry.current_level}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Trophy className="w-3 h-3" />
              {entry.badge_count} {language === 'vi' ? 'huy hiệu' : 'badges'}
            </span>
          </div>
        </div>

        {/* XP */}
        <Badge variant="secondary" className="flex-shrink-0 bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
          <Zap className="w-3 h-3 mr-1" />
          {showWeeklyXP && entry.xp_earned_this_week !== undefined
            ? `+${entry.xp_earned_this_week.toLocaleString()}`
            : entry.total_xp.toLocaleString()
          } XP
        </Badge>
      </div>
    );
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500" />
            {language === 'vi' ? 'Bảng xếp hạng' : 'Leaderboard'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-yellow-500" />
          {language === 'vi' ? 'Bảng xếp hạng' : 'Leaderboard'}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="weekly" className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {language === 'vi' ? 'Tuần này' : 'This Week'}
            </TabsTrigger>
            <TabsTrigger value="alltime" className="flex items-center gap-1">
              <TrendingUp className="w-4 h-4" />
              {language === 'vi' ? 'Tất cả' : 'All Time'}
            </TabsTrigger>
            <TabsTrigger value="rewards" className="flex items-center gap-1">
              <Gift className="w-4 h-4" />
              {language === 'vi' ? 'Phần thưởng' : 'Rewards'}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="weekly" className="space-y-2 mt-4">
            {weeklyLeaderboard.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground">
                  {language === 'vi' 
                    ? 'Chưa có hoạt động tuần này. Hãy bắt đầu kiếm XP!' 
                    : 'No activity this week. Start earning XP!'}
                </p>
              </div>
            ) : (
              weeklyLeaderboard.map((entry) => renderLeaderboardEntry(entry, true))
            )}
            
            <p className="text-xs text-center text-muted-foreground pt-2">
              {language === 'vi' 
                ? 'Reset vào 00:00 Chủ Nhật hàng tuần' 
                : 'Resets every Sunday at 00:00'}
            </p>
          </TabsContent>

          <TabsContent value="alltime" className="space-y-2 mt-4">
            {allTimeLeaderboard.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                {language === 'vi' ? 'Chưa có dữ liệu' : 'No data yet'}
              </p>
            ) : (
              allTimeLeaderboard.map((entry) => renderLeaderboardEntry(entry, false))
            )}
          </TabsContent>

          <TabsContent value="rewards" className="mt-4 space-y-4">
            {/* Rewards table */}
            <div className="rounded-lg border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium">
                      {language === 'vi' ? 'Hạng' : 'Rank'}
                    </th>
                    <th className="px-4 py-2 text-center font-medium">XP</th>
                    <th className="px-4 py-2 text-center font-medium">Credits</th>
                  </tr>
                </thead>
                <tbody>
                  {WEEKLY_REWARDS.map((reward, i) => (
                    <tr key={i} className={i < 3 ? getRankStyle(i + 1) : 'bg-card'}>
                      <td className="px-4 py-2 flex items-center gap-2">
                        {typeof reward.rank === 'number' ? getRankIcon(reward.rank) : null}
                        <span>{typeof reward.rank === 'number' ? `#${reward.rank}` : reward.rank}</span>
                      </td>
                      <td className="px-4 py-2 text-center">
                        <Badge variant="outline" className="bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-300">
                          +{reward.xp} XP
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-center">
                        <Badge variant="outline" className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-300">
                          +{reward.credits}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* User's history */}
            {myHistory.length > 0 && (
              <div>
                <h4 className="font-medium mb-2 flex items-center gap-2">
                  <Trophy className="w-4 h-4" />
                  {language === 'vi' ? 'Lịch sử của bạn' : 'Your History'}
                </h4>
                <div className="space-y-2">
                  {myHistory.map((h) => (
                    <div key={h.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50 text-sm">
                      <div className="flex items-center gap-2">
                        {getRankIcon(h.rank)}
                        <span>#{h.rank}</span>
                        <span className="text-muted-foreground">
                          ({new Date(h.week_start).toLocaleDateString()} - {new Date(h.week_end).toLocaleDateString()})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">+{h.reward_xp} XP</Badge>
                        <Badge variant="outline" className="text-xs">+{h.reward_credits} 💎</Badge>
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
