import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from '@/contexts/LanguageContext';

interface Badge {
  id: string;
  name: string;
  name_vi: string;
  description: string;
  description_vi: string;
  icon: string;
  xp_reward: number;
  category: string;
}

interface BadgeUnlockDialogProps {
  badge: Badge | null;
  onClose: () => void;
}

export function BadgeUnlockDialog({ badge, onClose }: BadgeUnlockDialogProps) {
  const { language } = useLanguage();
  const [isAnimating, setIsAnimating] = useState(false);

  useEffect(() => {
    if (badge) {
      setIsAnimating(true);
      const timer = setTimeout(() => setIsAnimating(false), 1000);
      return () => clearTimeout(timer);
    }
  }, [badge]);

  if (!badge) return null;

  return (
    <Dialog open={!!badge} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-md bg-gradient-to-br from-yellow-50 via-amber-50 to-orange-50 dark:from-yellow-950 dark:via-amber-950 dark:to-orange-950 border-2 border-yellow-400/50">
        <div className="flex flex-col items-center py-8 space-y-6">
          {/* Glow effect */}
          <div className="absolute inset-0 bg-gradient-radial from-yellow-400/20 via-transparent to-transparent pointer-events-none" />
          
          {/* Badge icon with animation */}
          <div 
            className={`relative text-8xl ${isAnimating ? 'animate-bounce' : ''}`}
            style={{
              filter: 'drop-shadow(0 0 20px rgba(255, 215, 0, 0.8))',
              animation: isAnimating ? 'bounce 0.5s ease-in-out, pulse 2s infinite' : 'pulse 2s infinite'
            }}
          >
            <span className="relative z-10">{badge.icon}</span>
            <div className="absolute inset-0 blur-xl bg-yellow-400/50 rounded-full scale-75" />
          </div>

          {/* Congratulations text */}
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold bg-gradient-to-r from-yellow-600 via-amber-500 to-orange-500 bg-clip-text text-transparent">
              {language === 'vi' ? '🎉 Chúc mừng!' : '🎉 Congratulations!'}
            </h2>
            <p className="text-muted-foreground">
              {language === 'vi' ? 'Bạn đã mở khóa huy hiệu mới!' : 'You unlocked a new badge!'}
            </p>
          </div>

          {/* Badge name */}
          <div className="text-center space-y-1">
            <h3 className="text-xl font-semibold text-foreground">
              {language === 'vi' ? badge.name_vi : badge.name}
            </h3>
            <p className="text-sm text-muted-foreground">
              {language === 'vi' ? badge.description_vi : badge.description}
            </p>
          </div>

          {/* XP Reward */}
          <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-500 to-amber-500 rounded-full text-white font-bold shadow-lg">
            <span className="text-lg">+{badge.xp_reward} XP</span>
          </div>

          {/* Close button */}
          <Button 
            onClick={onClose}
            className="bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-white font-semibold px-8"
          >
            {language === 'vi' ? 'Tuyệt vời!' : 'Awesome!'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
