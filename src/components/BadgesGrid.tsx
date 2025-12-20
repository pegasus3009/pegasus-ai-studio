import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge as BadgeUI } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Lock, Share2, Sparkles, Zap, Trophy, CheckCircle2 } from 'lucide-react';
import ShareAchievementDialog from './ShareAchievementDialog';
import { cn } from '@/lib/utils';

interface Badge {
  id: string;
  name: string;
  name_vi: string;
  description: string;
  description_vi: string;
  icon: string;
  category: string;
  xp_reward: number;
  requirement_type: string;
  requirement_value: number;
  display_order: number;
}

interface UserBadge {
  id: string;
  badge_id: string;
  unlocked_at: string;
}

interface BadgesGridProps {
  badges: Badge[];
  userBadges: UserBadge[];
  loading?: boolean;
}

const CATEGORIES = [
  { key: 'all', label_en: 'All', label_vi: 'Tất cả', icon: '🏆', color: 'from-primary to-primary/70' },
  { key: 'streak', label_en: 'Streak', label_vi: 'Chuỗi ngày', icon: '🔥', color: 'from-orange-500 to-red-500' },
  { key: 'milestone', label_en: 'Milestone', label_vi: 'Cột mốc', icon: '⭐', color: 'from-yellow-500 to-amber-500' },
  { key: 'content', label_en: 'Content', label_vi: 'Nội dung', icon: '🎨', color: 'from-pink-500 to-rose-500' },
  { key: 'activity', label_en: 'Activity', label_vi: 'Hoạt động', icon: '⚡', color: 'from-blue-500 to-cyan-500' },
  { key: 'level', label_en: 'Level', label_vi: 'Cấp độ', icon: '📈', color: 'from-purple-500 to-violet-500' },
  { key: 'special', label_en: 'Special', label_vi: 'Đặc biệt', icon: '👑', color: 'from-amber-500 to-yellow-400' },
];

export function BadgesGrid({ badges, userBadges, loading }: BadgesGridProps) {
  const { language } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);

  const unlockedBadgeIds = new Set(userBadges.map(ub => ub.badge_id));
  const unlockedCount = userBadges.length;
  const totalCount = badges.length;

  const handleShareBadge = (badge: Badge) => {
    setSelectedBadge(badge);
    setShareDialogOpen(true);
  };

  const filteredBadges = selectedCategory === 'all' 
    ? badges 
    : badges.filter(b => b.category === selectedCategory);

  const getCategoryColor = (category: string) => {
    const cat = CATEGORIES.find(c => c.key === category);
    return cat?.color || 'from-gray-500 to-gray-400';
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
              <div key={i} className="aspect-square bg-muted rounded-xl animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-primary/5 to-transparent">
        <CardTitle className="flex items-center justify-between flex-wrap gap-4">
          <span className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 shadow-lg shadow-amber-500/20">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            {language === 'vi' ? 'Huy hiệu' : 'Badges'}
            <BadgeUI variant="secondary" className="ml-2">
              {unlockedCount}/{totalCount}
            </BadgeUI>
          </span>
          {unlockedCount > 0 && (
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Sparkles className="w-4 h-4 text-yellow-500" />
              {Math.round((unlockedCount / totalCount) * 100)}% {language === 'vi' ? 'hoàn thành' : 'complete'}
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        {/* Category filters with animation */}
        <div className="flex flex-wrap gap-2 mb-6">
          {CATEGORIES.map((cat, index) => {
            const isActive = selectedCategory === cat.key;
            const categoryCount = cat.key === 'all' 
              ? badges.length 
              : badges.filter(b => b.category === cat.key).length;
            
            return (
              <Button
                key={cat.key}
                variant={isActive ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCategory(cat.key)}
                className={cn(
                  "gap-1.5 transition-all duration-300",
                  isActive && `bg-gradient-to-r ${cat.color} border-0 shadow-lg`
                )}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <span>{cat.icon}</span>
                <span>{language === 'vi' ? cat.label_vi : cat.label_en}</span>
                <span className="text-xs opacity-70">({categoryCount})</span>
              </Button>
            );
          })}
        </div>

        {/* Badges grid with enhanced animations */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredBadges.map((badge, index) => {
            const isUnlocked = unlockedBadgeIds.has(badge.id);
            const userBadge = userBadges.find(ub => ub.badge_id === badge.id);
            const categoryColor = getCategoryColor(badge.category);

            return (
              <div
                key={badge.id}
                className={cn(
                  "group relative aspect-square rounded-2xl border-2 text-center transition-all duration-500",
                  "flex flex-col items-center justify-center p-3",
                  isUnlocked
                    ? `bg-gradient-to-br ${categoryColor} border-transparent shadow-xl hover:scale-105 hover:shadow-2xl cursor-pointer`
                    : 'bg-muted/30 border-muted hover:border-muted-foreground/30 hover:bg-muted/50'
                )}
                style={{ animationDelay: `${index * 30}ms` }}
              >
                {/* Lock icon for locked badges */}
                {!isUnlocked && (
                  <div className="absolute top-2 right-2 p-1.5 rounded-full bg-muted">
                    <Lock className="w-3 h-3 text-muted-foreground" />
                  </div>
                )}

                {/* Share button for unlocked */}
                {isUnlocked && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleShareBadge(badge);
                    }}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-white/20 hover:bg-white/40 transition-all opacity-0 group-hover:opacity-100"
                    title={language === 'vi' ? 'Chia sẻ' : 'Share'}
                  >
                    <Share2 className="w-3 h-3 text-white" />
                  </button>
                )}

                {/* Sparkle decorations for unlocked */}
                {isUnlocked && (
                  <>
                    <div className="absolute top-3 left-3 w-2 h-2 bg-white rounded-full animate-pulse opacity-80" />
                    <div className="absolute bottom-4 right-4 w-1.5 h-1.5 bg-white/60 rounded-full animate-ping" />
                  </>
                )}

                {/* Badge icon */}
                <div 
                  className={cn(
                    "relative text-5xl mb-2 transition-transform group-hover:scale-110",
                    isUnlocked 
                      ? 'drop-shadow-lg' 
                      : 'grayscale opacity-40'
                  )}
                >
                  {badge.icon}
                  {isUnlocked && (
                    <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center shadow-lg">
                      <CheckCircle2 className="w-3 h-3 text-white" />
                    </div>
                  )}
                </div>

                {/* Badge name */}
                <h4 className={cn(
                  "font-semibold text-sm mb-1 line-clamp-1",
                  isUnlocked ? 'text-white drop-shadow-md' : 'text-muted-foreground'
                )}>
                  {language === 'vi' ? badge.name_vi : badge.name}
                </h4>

                {/* XP reward */}
                <BadgeUI 
                  className={cn(
                    "text-xs",
                    isUnlocked 
                      ? 'bg-white/20 text-white border-white/30 hover:bg-white/30' 
                      : 'bg-muted'
                  )}
                >
                  <Zap className="w-3 h-3 mr-1" />
                  +{badge.xp_reward} XP
                </BadgeUI>

                {/* Unlocked date */}
                {isUnlocked && userBadge && (
                  <p className="text-[10px] text-white/70 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    {new Date(userBadge.unlocked_at).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US')}
                  </p>
                )}

                {/* Hover overlay for locked badges */}
                {!isUnlocked && (
                  <div className="absolute inset-0 rounded-2xl bg-background/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 opacity-0 group-hover:opacity-100 transition-all duration-300">
                    <p className="text-xs text-muted-foreground text-center mb-2">
                      {language === 'vi' ? badge.description_vi : badge.description}
                    </p>
                    <BadgeUI variant="outline" className="text-xs">
                      <Zap className="w-3 h-3 mr-1 text-primary" />
                      +{badge.xp_reward} XP
                    </BadgeUI>
                  </div>
                )}

                {/* Glow effect for unlocked */}
                {isUnlocked && (
                  <div className={cn(
                    "absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-40 transition-opacity blur-xl -z-10",
                    `bg-gradient-to-br ${categoryColor}`
                  )} />
                )}
              </div>
            );
          })}
        </div>

        {filteredBadges.length === 0 && (
          <div className="text-center py-12">
            <Trophy className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-muted-foreground">
              {language === 'vi' ? 'Không có huy hiệu nào trong danh mục này' : 'No badges in this category'}
            </p>
          </div>
        )}
      </CardContent>

      <ShareAchievementDialog
        open={shareDialogOpen}
        onOpenChange={setShareDialogOpen}
        badge={selectedBadge}
      />
    </Card>
  );
}
