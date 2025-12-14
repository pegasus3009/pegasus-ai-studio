import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import confetti from 'canvas-confetti';

interface UserXP {
  total_xp: number;
  current_level: number;
  streak_days: number;
  last_activity_date: string | null;
}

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
  notified: boolean;
  badge?: Badge;
}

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
  quest?: Quest;
}

export function useGamification() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [userXP, setUserXP] = useState<UserXP | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [userBadges, setUserBadges] = useState<UserBadge[]>([]);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [questProgress, setQuestProgress] = useState<QuestProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [newBadgeUnlocked, setNewBadgeUnlocked] = useState<Badge | null>(null);

  const triggerConfetti = useCallback(() => {
    const duration = 3000;
    const end = Date.now() + duration;

    const frame = () => {
      confetti({
        particleCount: 3,
        angle: 60,
        spread: 55,
        origin: { x: 0, y: 0.8 },
        colors: ['#FFD700', '#FFA500', '#FF6347', '#87CEEB', '#90EE90']
      });
      confetti({
        particleCount: 3,
        angle: 120,
        spread: 55,
        origin: { x: 1, y: 0.8 },
        colors: ['#FFD700', '#FFA500', '#FF6347', '#87CEEB', '#90EE90']
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    };

    frame();
  }, []);

  const loadUserXP = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('user_xp')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setUserXP({
          total_xp: data.total_xp,
          current_level: data.current_level,
          streak_days: data.streak_days,
          last_activity_date: data.last_activity_date
        });
      } else {
        // Initialize user XP
        const { data: newData, error: insertError } = await supabase
          .from('user_xp')
          .insert({ user_id: user.id })
          .select()
          .single();

        if (!insertError && newData) {
          setUserXP({
            total_xp: newData.total_xp,
            current_level: newData.current_level,
            streak_days: newData.streak_days,
            last_activity_date: newData.last_activity_date
          });
        }
      }
    } catch (error) {
      console.error('Error loading user XP:', error);
    }
  }, [user]);

  const loadBadges = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('badges')
        .select('*')
        .eq('is_active', true)
        .order('display_order');

      if (error) throw error;
      setBadges(data || []);
    } catch (error) {
      console.error('Error loading badges:', error);
    }
  }, []);

  const loadUserBadges = useCallback(async (badgesList?: Badge[]) => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('user_badges')
        .select('*')
        .eq('user_id', user.id);

      if (error) throw error;
      setUserBadges(data || []);

      // Check for unnotified badges - use provided badges list or current state
      const availableBadges = badgesList || badges;
      const unnotified = data?.filter(ub => !ub.notified);
      if (unnotified && unnotified.length > 0 && availableBadges.length > 0) {
        const badgeToNotify = availableBadges.find(b => b.id === unnotified[0].badge_id);
        if (badgeToNotify) {
          setNewBadgeUnlocked(badgeToNotify);
          triggerConfetti();
          
          // Mark as notified
          await supabase
            .from('user_badges')
            .update({ notified: true })
            .eq('id', unnotified[0].id);
        }
      }
    } catch (error) {
      console.error('Error loading user badges:', error);
    }
  }, [user, badges, triggerConfetti]);

  const loadQuests = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('daily_quests')
        .select('*')
        .eq('is_active', true)
        .order('display_order');

      if (error) throw error;
      setQuests(data || []);
    } catch (error) {
      console.error('Error loading quests:', error);
    }
  }, []);

  const loadQuestProgress = useCallback(async () => {
    if (!user) return;

    const today = new Date().toISOString().split('T')[0];

    try {
      const { data, error } = await supabase
        .from('user_quest_progress')
        .select('*')
        .eq('user_id', user.id)
        .eq('quest_date', today);

      if (error) throw error;
      setQuestProgress(data || []);
    } catch (error) {
      console.error('Error loading quest progress:', error);
    }
  }, [user]);

  const claimQuestReward = useCallback(async (questId: string) => {
    if (!user) return false;

    const today = new Date().toISOString().split('T')[0];
    const progress = questProgress.find(p => p.quest_id === questId);
    const quest = quests.find(q => q.id === questId);

    if (!progress || !progress.is_completed || progress.is_claimed || !quest) {
      return false;
    }

    try {
      // Mark as claimed
      const { error: updateError } = await supabase
        .from('user_quest_progress')
        .update({ is_claimed: true })
        .eq('id', progress.id);

      if (updateError) throw updateError;

      // Add XP
      const { data: xpResult, error: xpError } = await supabase
        .rpc('add_user_xp', {
          _user_id: user.id,
          _xp_amount: quest.xp_reward,
          _source: 'quest'
        });

      if (xpError) throw xpError;

      toast({
        title: "🎉 Nhận thưởng thành công!",
        description: `+${quest.xp_reward} XP`,
      });

      // Reload data
      await Promise.all([loadUserXP(), loadQuestProgress()]);

      return true;
    } catch (error) {
      console.error('Error claiming quest reward:', error);
      return false;
    }
  }, [user, questProgress, quests, toast, loadUserXP, loadQuestProgress]);

  const updateQuestProgress = useCallback(async (questType: string, amount: number = 1) => {
    if (!user) return;

    const today = new Date().toISOString().split('T')[0];
    const relevantQuests = quests.filter(q => q.quest_type === questType);

    for (const quest of relevantQuests) {
      try {
        // Get or create progress
        let progress = questProgress.find(p => p.quest_id === quest.id);

        if (!progress) {
          const { data: newProgress, error: insertError } = await supabase
            .from('user_quest_progress')
            .insert({
              user_id: user.id,
              quest_id: quest.id,
              current_progress: amount,
              quest_date: today
            })
            .select()
            .single();

          if (insertError) throw insertError;
          progress = newProgress;
        } else {
          const newProgressValue = progress.current_progress + amount;
          const isCompleted = newProgressValue >= quest.target_count;

          const { error: updateError } = await supabase
            .from('user_quest_progress')
            .update({
              current_progress: newProgressValue,
              is_completed: isCompleted
            })
            .eq('id', progress.id);

          if (updateError) throw updateError;

          if (isCompleted && !progress.is_completed) {
            toast({
              title: "✅ Nhiệm vụ hoàn thành!",
              description: `${quest.title_vi} - Nhận ${quest.xp_reward} XP`,
            });
          }
        }
      } catch (error) {
        console.error('Error updating quest progress:', error);
      }
    }

    await loadQuestProgress();
  }, [user, quests, questProgress, toast, loadQuestProgress]);

  const unlockBadge = useCallback(async (badgeId: string) => {
    if (!user) return false;

    const badge = badges.find(b => b.id === badgeId);
    const alreadyUnlocked = userBadges.some(ub => ub.badge_id === badgeId);

    if (!badge || alreadyUnlocked) return false;

    try {
      const { error: insertError } = await supabase
        .from('user_badges')
        .insert({
          user_id: user.id,
          badge_id: badgeId,
          notified: false
        });

      if (insertError) throw insertError;

      // Add XP for badge
      await supabase.rpc('add_user_xp', {
        _user_id: user.id,
        _xp_amount: badge.xp_reward,
        _source: 'badge'
      });

      setNewBadgeUnlocked(badge);
      triggerConfetti();

      await Promise.all([loadUserXP(), loadUserBadges()]);
      return true;
    } catch (error) {
      console.error('Error unlocking badge:', error);
      return false;
    }
  }, [user, badges, userBadges, triggerConfetti, loadUserXP, loadUserBadges]);

  const dismissBadgeNotification = useCallback(() => {
    setNewBadgeUnlocked(null);
  }, []);

  const getXPForNextLevel = useCallback((currentLevel: number) => {
    return Math.pow(currentLevel, 2) * 100;
  }, []);

  const getXPProgress = useCallback(() => {
    if (!userXP) return { current: 0, required: 100, percentage: 0 };

    const currentLevelXP = Math.pow(userXP.current_level - 1, 2) * 100;
    const nextLevelXP = getXPForNextLevel(userXP.current_level);
    const progressXP = userXP.total_xp - currentLevelXP;
    const requiredXP = nextLevelXP - currentLevelXP;
    const percentage = Math.min(100, (progressXP / requiredXP) * 100);

    return {
      current: progressXP,
      required: requiredXP,
      percentage
    };
  }, [userXP, getXPForNextLevel]);

  useEffect(() => {
    let isMounted = true;
    
    const loadAll = async () => {
      setLoading(true);
      
      // Load badges and quests first
      const [badgesData] = await Promise.all([loadBadges(), loadQuests()]);
      
      if (user && isMounted) {
        await Promise.all([loadUserXP(), loadQuestProgress()]);
        // Load user badges after badges are loaded to avoid infinite loop
        await loadUserBadges();
      }
      
      if (isMounted) {
        setLoading(false);
      }
    };

    loadAll();
    
    return () => {
      isMounted = false;
    };
  }, [user]); // Only depend on user, not on the callback functions

  // Auto check badges on load and periodically
  const checkAndUnlockBadges = useCallback(async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase.rpc('check_and_unlock_badges', {
        _user_id: user.id
      });
      
      if (error) throw error;
      
      const result = data as { badges_unlocked?: number } | null;
      if (result?.badges_unlocked && result.badges_unlocked > 0) {
        await loadUserBadges();
      }
    } catch (error) {
      console.error('Error checking badges:', error);
    }
  }, [user, loadUserBadges]);

  // Update login streak on load
  const updateLoginStreak = useCallback(async () => {
    if (!user) return;
    
    try {
      await supabase.rpc('update_login_streak', {
        _user_id: user.id
      });
      await loadUserXP();
    } catch (error) {
      console.error('Error updating login streak:', error);
    }
  }, [user, loadUserXP]);

  // Run on initial load - use a ref to track if already run
  const hasInitializedRef = useRef(false);
  
  useEffect(() => {
    if (user && !loading && !hasInitializedRef.current) {
      hasInitializedRef.current = true;
      updateLoginStreak();
      checkAndUnlockBadges();
    }
  }, [user, loading, updateLoginStreak, checkAndUnlockBadges]);

  return {
    userXP,
    badges,
    userBadges,
    quests,
    questProgress,
    loading,
    newBadgeUnlocked,
    claimQuestReward,
    updateQuestProgress,
    unlockBadge,
    dismissBadgeNotification,
    getXPProgress,
    triggerConfetti,
    checkAndUnlockBadges,
    updateLoginStreak,
    refreshData: async () => {
      await Promise.all([loadUserXP(), loadUserBadges(), loadQuestProgress()]);
      await checkAndUnlockBadges();
    }
  };
}
