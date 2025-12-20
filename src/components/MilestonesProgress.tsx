import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge as BadgeUI } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Target, Zap, Flame, Star, Users, Sparkles, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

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
  { key: 'milestone', label: 'Images', labelVi: 'Hình ảnh', icon: Target, color: 'from-blue-500 to-cyan-500', bgColor: 'bg-blue-500/10' },
  { key: 'xp', label: 'XP', labelVi: 'XP', icon: Zap, color: 'from-yellow-500 to-amber-500', bgColor: 'bg-yellow-500/10' },
  { key: 'level', label: 'Level', labelVi: 'Cấp độ', icon: Trophy, color: 'from-purple-500 to-violet-500', bgColor: 'bg-purple-500/10' },
  { key: 'streak', label: 'Streak', labelVi: 'Chuỗi', icon: Flame, color: 'from-orange-500 to-red-500', bgColor: 'bg-orange-500/10' },
  { key: 'referral', label: 'Referrals', labelVi: 'Giới thiệu', icon: Users, color: 'from-green-500 to-emerald-500', bgColor: 'bg-green-500/10' },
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
      {/* Overview Cards with animations */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {MILESTONE_CATEGORIES.map((cat, index) => {
          const Icon = cat.icon;
          const categoryBadges = getMilestonesByCategory(cat.key);
          const unlockedCount = categoryBadges.filter(b => isUnlocked(b.id)).length;
          const nextMilestone = getNextMilestone(cat.key);
          const isComplete = unlockedCount === categoryBadges.length && categoryBadges.length > 0;
          
          return (
            <Card 
              key={cat.key} 
              className={cn(
                "relative overflow-hidden transition-all duration-500 hover:scale-105 group",
                isComplete && "border-primary/50 shadow-lg shadow-primary/10"
              )}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <CardContent className="p-4 relative z-10">
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn(
                    "p-2 rounded-lg transition-transform group-hover:scale-110",
                    `bg-gradient-to-br ${cat.color}`
                  )}>
                    <Icon className="h-4 w-4 text-white" />
                  </div>
                  <span className="font-medium text-sm">
                    {language === 'vi' ? cat.labelVi : cat.label}
                  </span>
                  {isComplete && (
                    <CheckCircle2 className="w-4 h-4 text-green-500 ml-auto" />
                  )}
                </div>
                <div className="text-2xl font-bold flex items-baseline gap-1">
                  <span className={isComplete ? 'text-primary' : ''}>{unlockedCount}</span>
                  <span className="text-muted-foreground text-lg">/{categoryBadges.length}</span>
                </div>
                {nextMilestone && (
                  <div className="mt-2">
                    <div className="relative">
                      <Progress value={getProgress(nextMilestone)} className="h-2" />
                      {/* Shimmer on progress */}
                      <div 
                        className="absolute top-0 left-0 h-full bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer rounded-full"
                        style={{ width: `${getProgress(nextMilestone)}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {language === 'vi' ? 'Tiếp: ' : 'Next: '}
                      {language === 'vi' ? nextMilestone.name_vi : nextMilestone.name}
                    </p>
                  </div>
                )}
                {isComplete && (
                  <div className="mt-2">
                    <BadgeUI className="bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xs">
                      <Sparkles className="w-3 h-3 mr-1" />
                      {language === 'vi' ? 'Hoàn thành!' : 'Complete!'}
                    </BadgeUI>
                  </div>
                )}
              </CardContent>
              {/* Glow effect */}
              <div className={cn(
                "absolute inset-0 opacity-0 group-hover:opacity-30 transition-opacity blur-xl",
                `bg-gradient-to-br ${cat.color}`
              )} />
            </Card>
          );
        })}
      </div>

      {/* Detailed Milestones */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-2 bg-gradient-to-r from-primary/5 to-transparent">
          <CardTitle className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-gradient-to-br from-yellow-500 to-amber-500 shadow-lg shadow-yellow-500/20">
              <Star className="h-5 w-5 text-white" />
            </div>
            {language === 'vi' ? 'Mốc thành tích' : 'Achievement Milestones'}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <Tabs defaultValue="milestone">
            <TabsList className="grid grid-cols-5 mb-4 h-auto p-1">
              {MILESTONE_CATEGORIES.map((cat, index) => {
                const Icon = cat.icon;
                return (
                  <TabsTrigger 
                    key={cat.key} 
                    value={cat.key} 
                    className="text-xs sm:text-sm py-2 gap-1.5 data-[state=active]:shadow-md transition-all"
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden sm:inline">{language === 'vi' ? cat.labelVi : cat.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {MILESTONE_CATEGORIES.map(cat => {
              const categoryBadges = getMilestonesByCategory(cat.key);
              
              return (
                <TabsContent key={cat.key} value={cat.key} className="space-y-3 animate-fade-in">
                  {categoryBadges.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      {language === 'vi' ? 'Chưa có mốc nào' : 'No milestones yet'}
                    </div>
                  ) : (
                    categoryBadges.map((badge, idx) => {
                      const unlocked = isUnlocked(badge.id);
                      const progress = getProgress(badge);
                      const currentValue = getCurrentValue(badge.requirement_type);
                      
                      return (
                        <div
                          key={badge.id}
                          className={cn(
                            "relative p-4 rounded-xl border-2 transition-all duration-500 group",
                            unlocked 
                              ? `bg-gradient-to-r ${cat.bgColor} border-primary/30 shadow-md` 
                              : 'bg-card border-border hover:border-primary/20'
                          )}
                          style={{ animationDelay: `${idx * 50}ms` }}
                        >
                          {/* Glow for unlocked */}
                          {unlocked && (
                            <div className={cn(
                              "absolute inset-0 rounded-xl opacity-20 blur-xl -z-10",
                              `bg-gradient-to-r ${cat.color}`
                            )} />
                          )}

                          <div className="flex items-start gap-4">
                            {/* Icon with effects */}
                            <div className={cn(
                              "relative text-4xl transition-transform group-hover:scale-110",
                              unlocked ? '' : 'grayscale opacity-40'
                            )}>
                              {badge.icon}
                              {unlocked && (
                                <>
                                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center shadow-lg">
                                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                    </svg>
                                  </div>
                                  <Sparkles className="absolute -bottom-1 -left-1 w-4 h-4 text-yellow-500 animate-pulse" />
                                </>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <h4 className={cn(
                                  "font-semibold",
                                  unlocked ? 'text-foreground' : 'text-muted-foreground'
                                )}>
                                  {language === 'vi' ? badge.name_vi : badge.name}
                                </h4>
                                {unlocked && (
                                  <BadgeUI className="bg-gradient-to-r from-green-500 to-emerald-500 text-white text-xs border-0">
                                    <CheckCircle2 className="w-3 h-3 mr-1" />
                                    {language === 'vi' ? 'Đã đạt' : 'Unlocked'}
                                  </BadgeUI>
                                )}
                                <BadgeUI variant="outline" className={cn(
                                  "text-xs",
                                  unlocked && "border-primary/50 text-primary"
                                )}>
                                  <Zap className="w-3 h-3 mr-1" />
                                  +{badge.xp_reward} XP
                                </BadgeUI>
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {language === 'vi' ? badge.description_vi : badge.description}
                              </p>
                              {!unlocked && (
                                <div className="mt-3">
                                  <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                                    <span className="font-medium">{currentValue.toLocaleString()}</span>
                                    <span>{badge.requirement_value.toLocaleString()}</span>
                                  </div>
                                  <div className="relative">
                                    <Progress value={progress} className="h-2.5" />
                                    {/* Animated shimmer */}
                                    {progress > 0 && (
                                      <div 
                                        className="absolute top-0 left-0 h-full bg-gradient-to-r from-transparent via-white/40 to-transparent animate-shimmer rounded-full"
                                        style={{ width: `${progress}%` }}
                                      />
                                    )}
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-1">
                                    {Math.round(progress)}% {language === 'vi' ? 'hoàn thành' : 'complete'}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                          
                          {/* Connection line */}
                          {idx < categoryBadges.length - 1 && (
                            <div className={cn(
                              "absolute left-[2rem] top-full w-0.5 h-3",
                              unlocked ? 'bg-primary/30' : 'bg-border'
                            )} />
                          )}
                        </div>
                      );
                    })
                  )}
                </TabsContent>
              );
            })}
          </Tabs>
        </CardContent>
      </Card>

      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        .animate-shimmer {
          animation: shimmer 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};
