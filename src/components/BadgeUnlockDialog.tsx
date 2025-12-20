import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from '@/contexts/LanguageContext';
import { Sparkles, Star, Zap } from 'lucide-react';
import confetti from 'canvas-confetti';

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
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    if (badge) {
      setIsAnimating(true);
      setShowDetails(false);
      
      // Trigger epic confetti
      const triggerConfetti = () => {
        // Gold burst
        confetti({
          particleCount: 100,
          spread: 100,
          origin: { y: 0.4 },
          colors: ['#FFD700', '#FFA500', '#FFFF00', '#FF6347'],
          shapes: ['star', 'circle']
        });

        // Side cannons
        setTimeout(() => {
          confetti({
            particleCount: 50,
            angle: 60,
            spread: 55,
            origin: { x: 0, y: 0.6 },
            colors: ['#FFD700', '#FFA500']
          });
          confetti({
            particleCount: 50,
            angle: 120,
            spread: 55,
            origin: { x: 1, y: 0.6 },
            colors: ['#FFD700', '#FFA500']
          });
        }, 300);
      };

      triggerConfetti();
      
      const animTimer = setTimeout(() => setIsAnimating(false), 1500);
      const detailsTimer = setTimeout(() => setShowDetails(true), 500);
      
      return () => {
        clearTimeout(animTimer);
        clearTimeout(detailsTimer);
      };
    }
  }, [badge]);

  if (!badge) return null;

  return (
    <Dialog open={!!badge} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-md overflow-hidden bg-gradient-to-br from-yellow-50 via-amber-50 to-orange-50 dark:from-yellow-950 dark:via-amber-950 dark:to-orange-950 border-2 border-yellow-400/50 shadow-2xl">
        {/* Animated background rays */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200%] h-[200%]">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-yellow-400/10 to-transparent animate-spin"
              style={{ animationDuration: '10s' }} />
          </div>
        </div>

        {/* Sparkles decoration */}
        <div className="absolute top-4 left-4 text-yellow-500 animate-pulse">
          <Sparkles className="w-6 h-6" />
        </div>
        <div className="absolute top-4 right-4 text-orange-500 animate-pulse" style={{ animationDelay: '0.5s' }}>
          <Star className="w-5 h-5 fill-current" />
        </div>
        <div className="absolute bottom-4 left-4 text-amber-500 animate-pulse" style={{ animationDelay: '0.3s' }}>
          <Star className="w-4 h-4 fill-current" />
        </div>
        <div className="absolute bottom-4 right-4 text-yellow-400 animate-pulse" style={{ animationDelay: '0.7s' }}>
          <Sparkles className="w-5 h-5" />
        </div>
        
        <div className="flex flex-col items-center py-8 space-y-6 relative z-10">
          {/* Badge icon with epic animation */}
          <div 
            className={`relative ${isAnimating ? 'animate-bounce' : ''}`}
            style={{ animationDuration: '0.6s' }}
          >
            {/* Outer glow rings */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-40 h-40 rounded-full bg-gradient-to-r from-yellow-400/30 to-orange-400/30 animate-ping" 
                style={{ animationDuration: '2s' }} />
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-32 h-32 rounded-full bg-gradient-to-r from-yellow-400/40 to-amber-400/40 animate-pulse" />
            </div>
            
            {/* Badge circle background */}
            <div className="relative w-28 h-28 rounded-full bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-400 shadow-2xl flex items-center justify-center"
              style={{ boxShadow: '0 0 60px rgba(255, 215, 0, 0.6), 0 0 100px rgba(255, 165, 0, 0.4)' }}>
              <span className={`text-6xl ${isAnimating ? 'animate-pulse' : ''}`}
                style={{ filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.3))' }}>
                {badge.icon}
              </span>
            </div>

            {/* Floating particles */}
            <div className="absolute -top-2 -right-2 text-2xl animate-bounce" style={{ animationDelay: '0.2s' }}>✨</div>
            <div className="absolute -bottom-2 -left-2 text-2xl animate-bounce" style={{ animationDelay: '0.4s' }}>⭐</div>
          </div>

          {/* Congratulations text with animation */}
          <div className={`text-center space-y-2 transition-all duration-500 ${showDetails ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <div className="flex items-center justify-center gap-2 mb-2">
              <span className="text-2xl">🎉</span>
              <h2 className="text-2xl font-bold bg-gradient-to-r from-yellow-600 via-amber-500 to-orange-500 bg-clip-text text-transparent">
                {language === 'vi' ? 'Chúc mừng!' : 'Congratulations!'}
              </h2>
              <span className="text-2xl">🎉</span>
            </div>
            <p className="text-muted-foreground">
              {language === 'vi' ? 'Bạn đã mở khóa huy hiệu mới!' : 'You unlocked a new badge!'}
            </p>
          </div>

          {/* Badge details */}
          <div className={`text-center space-y-3 transition-all duration-500 delay-200 ${showDetails ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
            <h3 className="text-xl font-bold text-foreground">
              {language === 'vi' ? badge.name_vi : badge.name}
            </h3>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto">
              {language === 'vi' ? badge.description_vi : badge.description}
            </p>
          </div>

          {/* XP Reward with animation */}
          <div className={`transition-all duration-500 delay-300 ${showDetails ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}>
            <div className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-yellow-500 via-amber-500 to-orange-500 rounded-full text-white font-bold shadow-lg animate-pulse">
              <Zap className="w-5 h-5" />
              <span className="text-xl">+{badge.xp_reward} XP</span>
              <Sparkles className="w-4 h-4" />
            </div>
          </div>

          {/* Close button */}
          <Button 
            onClick={onClose}
            size="lg"
            className={`bg-gradient-to-r from-yellow-500 via-amber-500 to-orange-500 hover:from-yellow-600 hover:via-amber-600 hover:to-orange-600 text-white font-bold px-10 shadow-lg hover:shadow-xl transition-all hover:scale-105 ${showDetails ? 'opacity-100' : 'opacity-0'}`}
          >
            {language === 'vi' ? '🎊 Tuyệt vời!' : '🎊 Awesome!'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
