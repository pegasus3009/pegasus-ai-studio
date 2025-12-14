import { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, Medal, Award, Crown, Star, Zap } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface LeaderboardEntry {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  total_xp: number;
  current_level: number;
  badge_count: number;
  rank: number;
}

export function XPLeaderboard() {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadLeaderboard = async () => {
      try {
        const { data, error } = await supabase.rpc('get_xp_leaderboard', { _limit: 10 });
        if (error) throw error;
        setLeaderboard(data || []);
      } catch (error) {
        console.error('Error loading leaderboard:', error);
      } finally {
        setLoading(false);
      }
    };

    loadLeaderboard();
  }, []);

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
          {language === 'vi' ? 'Bảng xếp hạng XP' : 'XP Leaderboard'}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {leaderboard.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">
            {language === 'vi' ? 'Chưa có dữ liệu' : 'No data yet'}
          </p>
        ) : (
          leaderboard.map((entry) => {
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
                  {entry.total_xp.toLocaleString()} XP
                </Badge>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
