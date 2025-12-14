import { useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge as BadgeUI } from '@/components/ui/badge';
import { Lock, Share2 } from 'lucide-react';
import ShareAchievementDialog from './ShareAchievementDialog';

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
  { key: 'all', label_en: 'All', label_vi: 'Tất cả', icon: '🏆' },
  { key: 'streak', label_en: 'Streak', label_vi: 'Chuỗi ngày', icon: '🔥' },
  { key: 'milestone', label_en: 'Milestone', label_vi: 'Cột mốc', icon: '⭐' },
  { key: 'content', label_en: 'Content', label_vi: 'Nội dung', icon: '🎨' },
  { key: 'activity', label_en: 'Activity', label_vi: 'Hoạt động', icon: '⚡' },
  { key: 'level', label_en: 'Level', label_vi: 'Cấp độ', icon: '📈' },
  { key: 'special', label_en: 'Special', label_vi: 'Đặc biệt', icon: '👑' },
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <span>🏆</span>
            {language === 'vi' ? 'Huy hiệu' : 'Badges'} ({unlockedCount}/{totalCount})
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Category filters */}
        <div className="flex flex-wrap gap-2 mb-6">
          {CATEGORIES.map(cat => (
            <button
              key={cat.key}
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all flex items-center gap-1.5 ${
                selectedCategory === cat.key
                  ? 'bg-primary text-primary-foreground shadow-md'
                  : 'bg-muted hover:bg-muted/80 text-muted-foreground'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{language === 'vi' ? cat.label_vi : cat.label_en}</span>
            </button>
          ))}
        </div>

        {/* Badges grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredBadges.map(badge => {
            const isUnlocked = unlockedBadgeIds.has(badge.id);
            const userBadge = userBadges.find(ub => ub.badge_id === badge.id);

            return (
              <div
                key={badge.id}
                className={`relative p-4 rounded-xl border-2 text-center transition-all ${
                  isUnlocked
                    ? 'bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-950/30 dark:to-yellow-950/30 border-amber-300 dark:border-amber-700 shadow-md'
                    : 'bg-muted/30 border-muted hover:border-muted-foreground/20'
                }`}
              >
                {/* Lock icon for locked badges */}
                {!isUnlocked && (
                  <div className="absolute top-2 right-2">
                    <Lock className="w-4 h-4 text-muted-foreground" />
                  </div>
                )}

                {/* Badge icon */}
                <div 
                  className={`text-5xl mb-3 ${
                    isUnlocked 
                      ? '' 
                      : 'grayscale opacity-40'
                  }`}
                  style={isUnlocked ? {
                    filter: 'drop-shadow(0 2px 8px rgba(255, 215, 0, 0.4))'
                  } : {}}
                >
                  {badge.icon}
                </div>

                {/* Badge name */}
                <h4 className={`font-medium text-sm mb-1 ${
                  isUnlocked ? 'text-foreground' : 'text-muted-foreground'
                }`}>
                  {language === 'vi' ? badge.name_vi : badge.name}
                </h4>

                {/* Badge description */}
                <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                  {language === 'vi' ? badge.description_vi : badge.description}
                </p>

                {/* XP reward */}
                <BadgeUI 
                  variant={isUnlocked ? "default" : "secondary"}
                  className={`text-xs ${
                    isUnlocked 
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0' 
                      : ''
                  }`}
                >
                  +{badge.xp_reward} XP
                </BadgeUI>

                {/* Unlocked date and share button */}
                {isUnlocked && userBadge && (
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <p className="text-[10px] text-muted-foreground">
                      {new Date(userBadge.unlocked_at).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US')}
                    </p>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShareBadge(badge);
                      }}
                      className="p-1 rounded-full hover:bg-primary/10 transition-colors"
                      title={language === 'vi' ? 'Chia sẻ' : 'Share'}
                    >
                      <Share2 className="w-3 h-3 text-primary" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {filteredBadges.length === 0 && (
          <p className="text-center text-muted-foreground py-8">
            {language === 'vi' ? 'Không có huy hiệu nào trong danh mục này' : 'No badges in this category'}
          </p>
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
