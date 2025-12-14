import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge as BadgeUI } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Target, Zap, Flame, Star, Users } from "lucide-react";

interface Badge {
  id: string;
  name: string;
  name_vi: string;
  description: string;
  description_vi: string;
  icon: string;
  category: string;
  requirement_type: string;
  requirement_value: number;
  xp_reward: number;
}

interface UserBadge {
  id: string;
  badge_id: string;
  unlocked_at: string;
}

interface UserStats {
  images_created: number;
  total_xp: number;
  current_level: number;
  login_streak: number;
  referrals: number;
}

interface MilestonesProgressProps {
  badges: Badge[];
  userBadges: UserBadge[];
  userStats: UserStats;
  loading?: boolean;
}

const MILESTONE_CATEGORIES = [
  { key: 'milestone', label: 'Images', labelVi: 'Hình ảnh', icon: Target, color: 'text-blue-500' },
  { key: 'xp', label: 'XP', labelVi: 'XP', icon: Zap, color: 'text-yellow-500' },
  { key: 'level', label: 'Level', labelVi: 'Cấp độ', icon: Trophy, color: 'text-purple-500' },
  { key: 'streak', label: 'Streak', labelVi: 'Chuỗi', icon: Flame, color: 'text-orange-500' },
  { key: 'referral', label: 'Referrals', labelVi: 'Giới thiệu', icon: Users, color: 'text-green-500' },
];

export const MilestonesProgress = ({ badges, userBadges, userStats, loading }: MilestonesProgressProps) => {
  const { language } = useLanguage();

  const isUnlocked = (badgeId: string) => {
    return userBadges.some(ub => ub.badge_id === badgeId);
  };

  const getCurrentValue = (requirementType: string): number => {
    switch (requirementType) {
      case 'images_created': return userStats.images_created;
      case 'total_xp': return userStats.total_xp;
      case 'level_reached': return userStats.current_level;
      case 'login_streak': return userStats.login_streak;
      case 'referrals': return userStats.referrals;
      default: return 0;
    }
  };

  const getMilestonesByCategory = (category: string) => {
    return badges
      .filter(b => b.category === category)
      .sort((a, b) => a.requirement_value - b.requirement_value);
  };

  const getNextMilestone = (category: string) => {
    const categoryBadges = getMilestonesByCategory(category);
    return categoryBadges.find(b => !isUnlocked(b.id));
  };

  const getProgress = (badge: Badge): number => {
    const current = getCurrentValue(badge.requirement_type);
    return Math.min((current / badge.requirement_value) * 100, 100);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {MILESTONE_CATEGORIES.map(cat => {
          const Icon = cat.icon;
          const categoryBadges = getMilestonesByCategory(cat.key);
          const unlockedCount = categoryBadges.filter(b => isUnlocked(b.id)).length;
          const nextMilestone = getNextMilestone(cat.key);
          
          return (
            <Card key={cat.key} className="relative overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Icon className={`h-5 w-5 ${cat.color}`} />
                  <span className="font-medium text-sm">
                    {language === 'vi' ? cat.labelVi : cat.label}
                  </span>
                </div>
                <div className="text-2xl font-bold">
                  {unlockedCount}/{categoryBadges.length}
                </div>
                {nextMilestone && (
                  <div className="mt-2">
                    <Progress value={getProgress(nextMilestone)} className="h-1.5" />
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {language === 'vi' ? 'Tiếp theo: ' : 'Next: '}
                      {language === 'vi' ? nextMilestone.name_vi : nextMilestone.name}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Detailed Milestones */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-yellow-500" />
            {language === 'vi' ? 'Mốc thành tích' : 'Achievement Milestones'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="milestone">
            <TabsList className="grid grid-cols-5 mb-4">
              {MILESTONE_CATEGORIES.map(cat => (
                <TabsTrigger key={cat.key} value={cat.key} className="text-xs sm:text-sm">
                  {language === 'vi' ? cat.labelVi : cat.label}
                </TabsTrigger>
              ))}
            </TabsList>

            {MILESTONE_CATEGORIES.map(cat => {
              const categoryBadges = getMilestonesByCategory(cat.key);
              
              return (
                <TabsContent key={cat.key} value={cat.key} className="space-y-3">
                  {categoryBadges.map((badge, idx) => {
                    const unlocked = isUnlocked(badge.id);
                    const progress = getProgress(badge);
                    const currentValue = getCurrentValue(badge.requirement_type);
                    
                    return (
                      <div
                        key={badge.id}
                        className={`relative p-4 rounded-lg border transition-all ${
                          unlocked 
                            ? 'bg-primary/5 border-primary/30' 
                            : 'bg-muted/30 border-border'
                        }`}
                      >
                        <div className="flex items-start gap-4">
                          <div className={`text-3xl ${unlocked ? '' : 'grayscale opacity-50'}`}>
                            {badge.icon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className={`font-semibold ${unlocked ? 'text-foreground' : 'text-muted-foreground'}`}>
                                {language === 'vi' ? badge.name_vi : badge.name}
                              </h4>
                              {unlocked && (
                                <BadgeUI variant="default" className="bg-green-500 text-xs">
                                  {language === 'vi' ? 'Đã đạt' : 'Unlocked'}
                                </BadgeUI>
                              )}
                              <BadgeUI variant="outline" className="text-xs">
                                +{badge.xp_reward} XP
                              </BadgeUI>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                              {language === 'vi' ? badge.description_vi : badge.description}
                            </p>
                            {!unlocked && (
                              <div className="mt-2">
                                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                                  <span>{currentValue.toLocaleString()}</span>
                                  <span>{badge.requirement_value.toLocaleString()}</span>
                                </div>
                                <Progress value={progress} className="h-2" />
                              </div>
                            )}
                          </div>
                        </div>
                        
                        {/* Connection line */}
                        {idx < categoryBadges.length - 1 && (
                          <div className="absolute left-[1.75rem] top-full w-0.5 h-3 bg-border" />
                        )}
                      </div>
                    );
                  })}
                </TabsContent>
              );
            })}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};
