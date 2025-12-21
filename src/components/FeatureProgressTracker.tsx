import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Image,
  Wand2,
  Palette,
  Users,
  History,
  CreditCard,
  User,
  Share2,
  CheckCircle2,
  Circle,
  Trophy,
  ChevronDown,
  ChevronUp,
  Sparkles,
  X
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import confetti from 'canvas-confetti';

interface FeatureItem {
  id: string;
  name: string;
  icon: React.ReactNode;
  route: string;
  color: string;
}

const FEATURES: FeatureItem[] = [
  { id: 'Restoration', name: 'Phục hồi ảnh', icon: <Image className="w-4 h-4" />, route: '/restoration', color: 'from-blue-500 to-cyan-500' },
  { id: 'Trends', name: 'Hiệu ứng AI', icon: <Wand2 className="w-4 h-4" />, route: '/trends', color: 'from-pink-500 to-rose-500' },
  { id: 'Studio', name: 'Studio sáng tạo', icon: <Palette className="w-4 h-4" />, route: '/studio', color: 'from-orange-500 to-amber-500' },
  { id: 'My Styles', name: 'Phong cách của tôi', icon: <Users className="w-4 h-4" />, route: '/my-styles', color: 'from-violet-500 to-purple-500' },
  { id: 'History', name: 'Lịch sử', icon: <History className="w-4 h-4" />, route: '/history', color: 'from-slate-500 to-gray-500' },
  { id: 'Top Up', name: 'Nạp credits', icon: <CreditCard className="w-4 h-4" />, route: '/top-up', color: 'from-emerald-500 to-teal-500' },
  { id: 'Profile', name: 'Hồ sơ', icon: <User className="w-4 h-4" />, route: '/profile', color: 'from-indigo-500 to-blue-500' },
  { id: 'Referral', name: 'Giới thiệu bạn bè', icon: <Share2 className="w-4 h-4" />, route: '/referral', color: 'from-amber-500 to-yellow-500' },
];

interface FeatureProgressTrackerProps {
  onClose?: () => void;
  compact?: boolean;
}

export const FeatureProgressTracker = ({ onClose, compact = false }: FeatureProgressTrackerProps) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [usedFeatures, setUsedFeatures] = useState<string[]>([]);
  const [isExpanded, setIsExpanded] = useState(!compact);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchFeatureUsage = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from('user_feature_usage')
          .select('feature_name')
          .eq('user_id', user.id);

        if (!error && data) {
          setUsedFeatures(data.map(item => item.feature_name));
        }
      } catch (err) {
        console.error('Error fetching feature usage:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchFeatureUsage();

    // Subscribe to changes
    const channel = supabase
      .channel('feature-usage-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_feature_usage',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newFeature = (payload.new as { feature_name: string }).feature_name;
            setUsedFeatures(prev => {
              if (!prev.includes(newFeature)) {
                // Celebrate when a new feature is used
                confetti({
                  particleCount: 30,
                  spread: 50,
                  origin: { y: 0.8 },
                  colors: ['#10b981', '#3b82f6', '#f59e0b']
                });
                return [...prev, newFeature];
              }
              return prev;
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const progressPercent = (usedFeatures.length / FEATURES.length) * 100;
  const isComplete = usedFeatures.length === FEATURES.length;

  if (!user) return null;

  // Check if onboarding was completed
  const onboardingCompleted = localStorage.getItem('onboarding_completed');
  if (!onboardingCompleted) return null;

  if (compact && !isExpanded) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsExpanded(true)}
        className="fixed bottom-20 right-4 z-50 gap-2 bg-background/95 backdrop-blur-sm shadow-lg border-primary/20"
      >
        <div className="relative">
          <Trophy className="w-4 h-4 text-primary" />
          {!isComplete && (
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-primary rounded-full animate-pulse" />
          )}
        </div>
        <span className="text-xs font-medium">{Math.round(progressPercent)}%</span>
      </Button>
    );
  }

  return (
    <Card className={`${compact ? 'fixed bottom-20 right-4 z-50 w-80' : 'w-full'} p-4 space-y-4 bg-background/95 backdrop-blur-sm shadow-xl border-primary/20 animate-scale-in`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`p-2 rounded-lg bg-gradient-to-r ${isComplete ? 'from-amber-500 to-yellow-500' : 'from-primary to-accent'}`}>
            <Trophy className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">
              {t('progress.title', 'Tiến độ khám phá')}
            </h3>
            <p className="text-xs text-muted-foreground">
              {usedFeatures.length}/{FEATURES.length} {t('progress.features', 'tính năng')}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-1">
          {compact && (
            <Button variant="ghost" size="icon" onClick={() => setIsExpanded(false)} className="h-8 w-8">
              <ChevronDown className="w-4 h-4" />
            </Button>
          )}
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{t('progress.progress', 'Tiến độ')}</span>
          <span className={`font-bold ${isComplete ? 'text-amber-500' : 'text-primary'}`}>
            {Math.round(progressPercent)}%
          </span>
        </div>
        <Progress 
          value={progressPercent} 
          className={`h-2 ${isComplete ? '[&>div]:bg-gradient-to-r [&>div]:from-amber-500 [&>div]:to-yellow-500' : ''}`}
        />
      </div>

      {/* Completion badge */}
      {isComplete && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-gradient-to-r from-amber-500/10 to-yellow-500/10 border border-amber-500/20">
          <Sparkles className="w-5 h-5 text-amber-500" />
          <div>
            <p className="text-sm font-medium text-amber-500">
              {t('progress.complete_title', 'Chúc mừng! 🎉')}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('progress.complete_desc', 'Bạn đã khám phá tất cả tính năng!')}
            </p>
          </div>
        </div>
      )}

      {/* Feature list */}
      <div className="space-y-2 max-h-60 overflow-y-auto">
        {FEATURES.map((feature) => {
          const isUsed = usedFeatures.includes(feature.id);
          return (
            <a
              key={feature.id}
              href={feature.route}
              className={`flex items-center gap-3 p-2 rounded-lg transition-all ${
                isUsed 
                  ? 'bg-primary/10 border border-primary/20' 
                  : 'bg-muted/50 hover:bg-muted border border-transparent'
              }`}
            >
              <div className={`p-1.5 rounded-md ${isUsed ? `bg-gradient-to-r ${feature.color} text-white` : 'bg-muted-foreground/20 text-muted-foreground'}`}>
                {feature.icon}
              </div>
              <span className={`flex-1 text-sm ${isUsed ? 'font-medium' : 'text-muted-foreground'}`}>
                {feature.name}
              </span>
              {isUsed ? (
                <CheckCircle2 className="w-4 h-4 text-primary" />
              ) : (
                <Circle className="w-4 h-4 text-muted-foreground/40" />
              )}
            </a>
          );
        })}
      </div>

      {/* Tips */}
      {!isComplete && (
        <p className="text-xs text-center text-muted-foreground">
          💡 {t('progress.tip', 'Sử dụng tất cả tính năng để nhận thưởng đặc biệt!')}
        </p>
      )}
    </Card>
  );
};

export default FeatureProgressTracker;
