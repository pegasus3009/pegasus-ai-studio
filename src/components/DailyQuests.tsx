import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Gift, CheckCircle, Clock, Loader2, Sparkles, Flame, Target, Zap, Star } from 'lucide-react';
import { useState } from 'react';
import confetti from 'canvas-confetti';

interface Quest {
  id: string;
  title: string;
  title_vi: string;
  description: string;
  description_vi: string;
  icon: string;
  xp_reward: number;
  quest_type: string;
  target_count: number;
  is_weekly: boolean;
}

interface QuestProgress {
  id: string;
  quest_id: string;
  current_progress: number;
  is_completed: boolean;
  is_claimed: boolean;
  quest_date: string;
}

interface DailyQuestsProps {
  quests: Quest[];
  questProgress: QuestProgress[];
  onClaimReward: (questId: string) => Promise<boolean>;
  loading?: boolean;
}

export function DailyQuests({ quests, questProgress, onClaimReward, loading }: DailyQuestsProps) {
  const { language } = useLanguage();
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [justClaimed, setJustClaimed] = useState<string | null>(null);

  const dailyQuests = quests.filter(q => !q.is_weekly);
  const weeklyQuests = quests.filter(q => q.is_weekly);

  const getProgress = (questId: string) => {
    return questProgress.find(p => p.quest_id === questId);
  };

  const triggerQuestCelebration = () => {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#FFD700', '#FFA500', '#FF6347', '#32CD32']
    });
  };

  const handleClaim = async (questId: string) => {
    setClaimingId(questId);
    const success = await onClaimReward(questId);
    if (success) {
      triggerQuestCelebration();
      setJustClaimed(questId);
      setTimeout(() => setJustClaimed(null), 2000);
    }
    setClaimingId(null);
  };

  const completedDaily = dailyQuests.filter(q => getProgress(q.id)?.is_completed).length;
  const completedWeekly = weeklyQuests.filter(q => getProgress(q.id)?.is_completed).length;

  const renderQuest = (quest: Quest) => {
    const progress = getProgress(quest.id);
    const currentProgress = progress?.current_progress || 0;
    const progressPercent = Math.min(100, (currentProgress / quest.target_count) * 100);
    const isCompleted = progress?.is_completed || false;
    const isClaimed = progress?.is_claimed || false;
    const isJustClaimed = justClaimed === quest.id;

    return (
      <div 
        key={quest.id}
        className={`relative p-4 rounded-xl border-2 transition-all duration-500 overflow-hidden ${
          isJustClaimed
            ? 'bg-gradient-to-br from-yellow-100 to-amber-100 dark:from-yellow-900/40 dark:to-amber-900/40 border-yellow-400 scale-[1.02] shadow-xl shadow-yellow-500/20'
            : isClaimed 
              ? 'bg-muted/30 border-muted opacity-70' 
              : isCompleted 
                ? 'bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/40 dark:to-emerald-950/40 border-green-400 shadow-lg shadow-green-500/10' 
                : 'bg-card border-border hover:border-primary/50 hover:shadow-md'
        }`}
      >
        {/* Progress glow effect */}
        {!isClaimed && !isCompleted && progressPercent > 0 && (
          <div 
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary/10 to-transparent pointer-events-none transition-all duration-1000"
            style={{ width: `${progressPercent}%` }}
          />
        )}

        {/* Claimed overlay effect */}
        {isJustClaimed && (
          <div className="absolute inset-0 bg-gradient-to-r from-yellow-500/20 via-amber-500/20 to-orange-500/20 animate-pulse pointer-events-none" />
        )}

        <div className="flex items-start gap-4 relative z-10">
          {/* Quest Icon with animation */}
          <div className={`text-4xl flex-shrink-0 p-2 rounded-xl ${
            isCompleted && !isClaimed 
              ? 'bg-green-100 dark:bg-green-900/30 animate-bounce' 
              : isClaimed 
                ? 'bg-muted' 
                : 'bg-primary/10'
          }`}
          style={{ animationDuration: '2s' }}>
            {quest.icon}
          </div>
          
          <div className="flex-1 min-w-0">
            {/* Title row */}
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h4 className={`font-semibold ${isClaimed ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                {language === 'vi' ? quest.title_vi : quest.title}
              </h4>
              {quest.is_weekly && (
                <Badge variant="outline" className="text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 border-purple-300">
                  <Clock className="w-3 h-3 mr-1" />
                  {language === 'vi' ? 'Tuần' : 'Weekly'}
                </Badge>
              )}
              {isCompleted && !isClaimed && (
                <Badge className="bg-green-500 text-white animate-pulse">
                  <Sparkles className="w-3 h-3 mr-1" />
                  {language === 'vi' ? 'Hoàn thành!' : 'Complete!'}
                </Badge>
              )}
            </div>
            
            {/* Description */}
            <p className="text-sm text-muted-foreground mb-3">
              {language === 'vi' ? quest.description_vi : quest.description}
            </p>
            
            {/* Progress bar with animation */}
            <div className="flex items-center gap-3 mb-3">
              <div className="flex-1 relative">
                <Progress 
                  value={progressPercent} 
                  className={`h-3 ${isCompleted ? 'bg-green-100' : ''}`}
                />
                {progressPercent > 0 && progressPercent < 100 && (
                  <div 
                    className="absolute top-0 h-3 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-pulse"
                    style={{ 
                      left: `${Math.max(0, progressPercent - 10)}%`, 
                      width: '20%',
                      animation: 'slideRight 2s infinite'
                    }}
                  />
                )}
              </div>
              <span className={`text-sm font-medium whitespace-nowrap ${
                isCompleted ? 'text-green-600' : 'text-muted-foreground'
              }`}>
                {currentProgress}/{quest.target_count}
              </span>
            </div>

            {/* Footer with XP reward and action */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="bg-gradient-to-r from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 text-amber-700 dark:text-amber-300 border-amber-300">
                  <Zap className="w-3 h-3 mr-1" />
                  +{quest.xp_reward} XP
                </Badge>
              </div>
              
              {isClaimed ? (
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle className="w-5 h-5" />
                  <span className="text-sm font-medium">
                    {language === 'vi' ? 'Đã nhận' : 'Claimed'}
                  </span>
                </div>
              ) : isCompleted ? (
                <Button 
                  size="sm" 
                  onClick={() => handleClaim(quest.id)}
                  disabled={claimingId === quest.id}
                  className="bg-gradient-to-r from-amber-500 via-orange-500 to-red-500 hover:from-amber-600 hover:via-orange-600 hover:to-red-600 text-white shadow-lg hover:shadow-xl transition-all hover:scale-105"
                >
                  {claimingId === quest.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Gift className="w-4 h-4 mr-2" />
                      {language === 'vi' ? 'Nhận thưởng' : 'Claim'}
                      <Sparkles className="w-3 h-3 ml-1" />
                    </>
                  )}
                </Button>
              ) : (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Target className="w-4 h-4" />
                  {language === 'vi' ? 'Đang thực hiện' : 'In progress'}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" />
            {language === 'vi' ? 'Nhiệm vụ' : 'Quests'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-12">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">
                {language === 'vi' ? 'Đang tải...' : 'Loading...'}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Daily Quests */}
      <Card className="overflow-hidden border-2">
        <CardHeader className="bg-gradient-to-r from-primary/5 to-amber-500/5">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-gradient-to-br from-primary to-primary/60 text-white">
                <Target className="w-5 h-5" />
              </div>
              <div>
                <span>{language === 'vi' ? 'Nhiệm vụ hàng ngày' : 'Daily Quests'}</span>
                <p className="text-sm font-normal text-muted-foreground mt-0.5">
                  {language === 'vi' ? 'Reset mỗi ngày lúc 00:00' : 'Resets daily at 00:00'}
                </p>
              </div>
            </CardTitle>
            <Badge variant="secondary" className="text-sm px-3 py-1">
              <Flame className="w-4 h-4 mr-1 text-orange-500" />
              {completedDaily}/{dailyQuests.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          {dailyQuests.length > 0 ? (
            dailyQuests.map(renderQuest)
          ) : (
            <div className="text-center py-8">
              <Target className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">
                {language === 'vi' ? 'Không có nhiệm vụ nào' : 'No quests available'}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Weekly Quests */}
      {weeklyQuests.length > 0 && (
        <Card className="overflow-hidden border-2 border-purple-200 dark:border-purple-800">
          <CardHeader className="bg-gradient-to-r from-purple-500/10 to-pink-500/10">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 text-white">
                  <Star className="w-5 h-5" />
                </div>
                <div>
                  <span>{language === 'vi' ? 'Nhiệm vụ hàng tuần' : 'Weekly Quests'}</span>
                  <p className="text-sm font-normal text-muted-foreground mt-0.5">
                    {language === 'vi' ? 'Phần thưởng lớn hơn!' : 'Bigger rewards!'}
                  </p>
                </div>
              </CardTitle>
              <Badge variant="secondary" className="text-sm px-3 py-1 bg-purple-100 dark:bg-purple-900/30">
                <Star className="w-4 h-4 mr-1 text-purple-500" />
                {completedWeekly}/{weeklyQuests.length}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            {weeklyQuests.map(renderQuest)}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
