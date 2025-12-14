import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge as BadgeUI } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Trophy, Star, Check, Edit2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface Badge {
  id: string;
  name: string;
  name_vi: string;
  icon: string;
  xp_reward: number;
}

interface UserBadge {
  id: string;
  badge_id: string;
  is_featured: boolean;
  unlocked_at: string;
  badges: Badge;
}

interface AchievementShowcaseProps {
  userId?: string;
  editable?: boolean;
}

export const AchievementShowcase = ({ userId, editable = true }: AchievementShowcaseProps) => {
  const { language } = useLanguage();
  const { user } = useAuth();
  const [userBadges, setUserBadges] = useState<UserBadge[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedBadges, setSelectedBadges] = useState<Set<string>>(new Set());

  const targetUserId = userId || user?.id;
  const isOwner = user?.id === targetUserId;
  const canEdit = editable && isOwner;

  useEffect(() => {
    if (targetUserId) {
      loadUserBadges();
    }
  }, [targetUserId]);

  const loadUserBadges = async () => {
    try {
      const { data, error } = await supabase
        .from('user_badges')
        .select(`
          id,
          badge_id,
          is_featured,
          unlocked_at,
          badges (
            id,
            name,
            name_vi,
            icon,
            xp_reward
          )
        `)
        .eq('user_id', targetUserId)
        .order('unlocked_at', { ascending: false });

      if (error) throw error;
      
      const badges = (data || []) as unknown as UserBadge[];
      setUserBadges(badges);
      setSelectedBadges(new Set(badges.filter(b => b.is_featured).map(b => b.badge_id)));
    } catch (error) {
      console.error('Error loading badges:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleBadge = (badgeId: string) => {
    setSelectedBadges(prev => {
      const newSet = new Set(prev);
      if (newSet.has(badgeId)) {
        newSet.delete(badgeId);
      } else if (newSet.size < 5) {
        newSet.add(badgeId);
      } else {
        toast.error(language === 'vi' ? 'Tối đa 5 huy hiệu' : 'Max 5 badges');
      }
      return newSet;
    });
  };

  const saveFeaturedBadges = async () => {
    if (!user) return;
    
    setSaving(true);
    try {
      // Reset all badges first
      await supabase
        .from('user_badges')
        .update({ is_featured: false })
        .eq('user_id', user.id);

      // Set selected as featured
      if (selectedBadges.size > 0) {
        await supabase
          .from('user_badges')
          .update({ is_featured: true })
          .eq('user_id', user.id)
          .in('badge_id', Array.from(selectedBadges));
      }

      toast.success(language === 'vi' ? 'Đã lưu showcase!' : 'Showcase saved!');
      setDialogOpen(false);
      loadUserBadges();
    } catch (error) {
      console.error('Error saving featured badges:', error);
      toast.error(language === 'vi' ? 'Lỗi lưu showcase' : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const featuredBadges = userBadges.filter(b => b.is_featured);

  if (loading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-12 w-12 rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (userBadges.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-6 text-center text-muted-foreground">
          <Trophy className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">
            {language === 'vi' ? 'Chưa có huy hiệu nào' : 'No badges yet'}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Star className="h-4 w-4 text-yellow-500" />
            {language === 'vi' ? 'Huy hiệu nổi bật' : 'Featured Badges'}
          </CardTitle>
          {canEdit && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8">
                  <Edit2 className="h-3 w-3 mr-1" />
                  {language === 'vi' ? 'Sửa' : 'Edit'}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {language === 'vi' ? 'Chọn huy hiệu nổi bật' : 'Select Featured Badges'}
                  </DialogTitle>
                </DialogHeader>
                <p className="text-sm text-muted-foreground mb-4">
                  {language === 'vi' 
                    ? 'Chọn tối đa 5 huy hiệu để hiển thị trên hồ sơ của bạn' 
                    : 'Select up to 5 badges to display on your profile'}
                </p>
                <div className="grid grid-cols-4 gap-2 max-h-64 overflow-y-auto">
                  {userBadges.map(ub => (
                    <button
                      key={ub.badge_id}
                      onClick={() => toggleBadge(ub.badge_id)}
                      className={`relative p-3 rounded-lg border-2 transition-all hover:scale-105 ${
                        selectedBadges.has(ub.badge_id)
                          ? 'border-primary bg-primary/10'
                          : 'border-border hover:border-primary/50'
                      }`}
                    >
                      <span className="text-2xl block text-center">{ub.badges.icon}</span>
                      <p className="text-xs text-center mt-1 truncate">
                        {language === 'vi' ? ub.badges.name_vi : ub.badges.name}
                      </p>
                      {selectedBadges.has(ub.badge_id) && (
                        <div className="absolute -top-1 -right-1 bg-primary rounded-full p-0.5">
                          <Check className="h-3 w-3 text-primary-foreground" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between items-center pt-4">
                  <span className="text-sm text-muted-foreground">
                    {selectedBadges.size}/5 {language === 'vi' ? 'đã chọn' : 'selected'}
                  </span>
                  <Button onClick={saveFeaturedBadges} disabled={saving}>
                    {saving ? (language === 'vi' ? 'Đang lưu...' : 'Saving...') : (language === 'vi' ? 'Lưu' : 'Save')}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {featuredBadges.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-2">
            {canEdit 
              ? (language === 'vi' ? 'Nhấn Sửa để chọn huy hiệu nổi bật' : 'Click Edit to select featured badges')
              : (language === 'vi' ? 'Chưa có huy hiệu nổi bật' : 'No featured badges')
            }
          </p>
        ) : (
          <div className="flex gap-2 flex-wrap">
            {featuredBadges.map(ub => (
              <div
                key={ub.badge_id}
                className="group relative flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-br from-primary/10 to-transparent border border-primary/20 hover:scale-105 transition-transform"
              >
                <span className="text-xl">{ub.badges.icon}</span>
                <span className="text-sm font-medium">
                  {language === 'vi' ? ub.badges.name_vi : ub.badges.name}
                </span>
                <BadgeUI variant="secondary" className="text-xs">
                  +{ub.badges.xp_reward} XP
                </BadgeUI>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};