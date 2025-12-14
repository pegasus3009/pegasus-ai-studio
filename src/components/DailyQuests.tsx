import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Gift, CheckCircle, Clock, Loader2 } from 'lucide-react';
import { useState } from 'react';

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

  const dailyQuests = quests.filter(q => !q.is_weekly);
  const weeklyQuests = quests.filter(q => q.is_weekly);

  const getProgress = (questId: string) => {
    return questProgress.find(p => p.quest_id === questId);
  };

  const handleClaim = async (questId: string) => {
    setClaimingId(questId);
    await onClaimReward(questId);
    setClaimingId(null);
  };

  const renderQuest = (quest: Quest) => {
    const progress = getProgress(quest.id);
    const currentProgress = progress?.current_progress || 0;
    const progressPercent = Math.min(100, (currentProgress / quest.target_count) * 100);
    const isCompleted = progress?.is_completed || false;
    const isClaimed = progress?.is_claimed || false;

    return (
      <div 
        key={quest.id}
        className={`p-4 rounded-lg border transition-all ${
          isClaimed 
            ? 'bg-muted/50 border-muted' 
            : isCompleted 
              ? 'bg-green-50 dark:bg-green-950/30 border-green-300 dark:border-green-700' 
              : 'bg-card border-border hover:border-primary/50'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="text-3xl flex-shrink-0">{quest.icon}</div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h4 className={`font-medium ${isClaimed ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                {language === 'vi' ? quest.title_vi : quest.title}
              </h4>
              {quest.is_weekly && (
                <Badge variant="outline" className="text-xs">
                  <Clock className="w-3 h-3 mr-1" />
                  {language === 'vi' ? 'Tuần' : 'Weekly'}
                </Badge>
              )}
            </div>
            
            <p className="text-sm text-muted-foreground mb-2">
              {language === 'vi' ? quest.description_vi : quest.description}
            </p>
            
            <div className="flex items-center gap-2 mb-2">
              <Progress value={progressPercent} className="flex-1 h-2" />
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {currentProgress}/{quest.target_count}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-amber-600 dark:text-amber-400">
                +{quest.xp_reward} XP
              </span>
              
              {isClaimed ? (
                <div className="flex items-center gap-1 text-muted-foreground text-sm">
                  <CheckCircle className="w-4 h-4" />
                  {language === 'vi' ? 'Đã nhận' : 'Claimed'}
                </div>
              ) : isCompleted ? (
                <Button 
                  size="sm" 
                  onClick={() => handleClaim(quest.id)}
                  disabled={claimingId === quest.id}
                  className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
                >
                  {claimingId === quest.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Gift className="w-4 h-4 mr-1" />
                      {language === 'vi' ? 'Nhận thưởng' : 'Claim'}
                    </>
                  )}
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {language === 'vi' ? 'Đang thực hiện...' : 'In progress...'}
                </span>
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
            <span>📋</span>
            {language === 'vi' ? 'Nhiệm vụ' : 'Quests'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Daily Quests */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span>📋</span>
            {language === 'vi' ? 'Nhiệm vụ hàng ngày' : 'Daily Quests'}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {dailyQuests.length > 0 ? (
            dailyQuests.map(renderQuest)
          ) : (
            <p className="text-muted-foreground text-center py-4">
              {language === 'vi' ? 'Không có nhiệm vụ nào' : 'No quests available'}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Weekly Quests */}
      {weeklyQuests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span>🏅</span>
              {language === 'vi' ? 'Nhiệm vụ hàng tuần' : 'Weekly Quests'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {weeklyQuests.map(renderQuest)}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
