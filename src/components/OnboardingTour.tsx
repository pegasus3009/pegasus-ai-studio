import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { 
  Sparkles, 
  Image, 
  Wand2, 
  Palette, 
  Users, 
  Gift, 
  ChevronRight, 
  ChevronLeft,
  X,
  Rocket,
  MapPin,
  CheckCircle2
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import confetti from 'canvas-confetti';

interface TourStep {
  icon: React.ReactNode;
  title: string;
  description: string;
  color: string;
  targetSelector?: string; // CSS selector for spotlight
  route?: string; // Associated route for tracking
}

interface OnboardingTourProps {
  onComplete: () => void;
}

interface SpotlightPosition {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const OnboardingTour = ({ onComplete }: OnboardingTourProps) => {
  const { t } = useLanguage();
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [spotlightPosition, setSpotlightPosition] = useState<SpotlightPosition | null>(null);
  const [showSpotlight, setShowSpotlight] = useState(false);

  const tourSteps: TourStep[] = [
    {
      icon: <Sparkles className="w-12 h-12" />,
      title: t('tour.welcome_title', 'Chào mừng đến với Pegasus AI! 🎉'),
      description: t('tour.welcome_desc', 'Nền tảng chỉnh sửa ảnh AI hàng đầu Việt Nam. Hãy để chúng tôi hướng dẫn bạn khám phá các tính năng tuyệt vời!'),
      color: 'from-violet-500 to-purple-600',
      targetSelector: '[data-tour="logo"]'
    },
    {
      icon: <Image className="w-12 h-12" />,
      title: t('tour.restoration_title', 'Phục hồi ảnh cũ'),
      description: t('tour.restoration_desc', 'Biến những bức ảnh cũ, mờ, hư hỏng thành ảnh sắc nét với công nghệ AI tiên tiến. Hoàn hảo cho ảnh gia đình, kỷ niệm.'),
      color: 'from-blue-500 to-cyan-500',
      targetSelector: '[data-tour="restoration"]',
      route: '/restoration'
    },
    {
      icon: <Wand2 className="w-12 h-12" />,
      title: t('tour.effects_title', 'Hiệu ứng trending'),
      description: t('tour.effects_desc', 'Khám phá hàng trăm hiệu ứng AI độc đáo: Ghibli, Anime, 3D, Oil Painting và nhiều hơn nữa. Biến ảnh thường thành tác phẩm nghệ thuật!'),
      color: 'from-pink-500 to-rose-500',
      targetSelector: '[data-tour="trends"]',
      route: '/trends'
    },
    {
      icon: <Palette className="w-12 h-12" />,
      title: t('tour.studio_title', 'Studio sáng tạo'),
      description: t('tour.studio_desc', 'Tạo ảnh từ mô tả văn bản, xóa nền, nâng cấp chất lượng, và nhiều công cụ chuyên nghiệp khác chờ bạn khám phá.'),
      color: 'from-orange-500 to-amber-500',
      targetSelector: '[data-tour="studio"]',
      route: '/studio'
    },
    {
      icon: <Users className="w-12 h-12" />,
      title: t('tour.couple_title', 'Ảnh đôi AI'),
      description: t('tour.couple_desc', 'Ghép ảnh hai người vào cùng một khung hình với nhiều phong cách lãng mạn. Hoàn hảo cho các cặp đôi và bạn bè!'),
      color: 'from-red-500 to-pink-500',
      targetSelector: '[data-tour="couple"]',
      route: '/studio'
    },
    {
      icon: <Gift className="w-12 h-12" />,
      title: t('tour.bonus_title', 'Nhận thưởng mỗi ngày'),
      description: t('tour.bonus_desc', 'Đăng nhập hàng ngày để nhận credits miễn phí, hoàn thành nhiệm vụ để kiếm XP và mở khóa huy hiệu đặc biệt!'),
      color: 'from-emerald-500 to-teal-500',
      targetSelector: '[data-tour="credits"]',
      route: '/achievements'
    }
  ];

  // Update spotlight position when step changes
  const updateSpotlightPosition = useCallback(() => {
    const currentTourStep = tourSteps[currentStep];
    if (currentTourStep.targetSelector) {
      const element = document.querySelector(currentTourStep.targetSelector);
      if (element) {
        const rect = element.getBoundingClientRect();
        setSpotlightPosition({
          top: rect.top - 8,
          left: rect.left - 8,
          width: rect.width + 16,
          height: rect.height + 16
        });
        setShowSpotlight(true);
      } else {
        setShowSpotlight(false);
      }
    } else {
      setShowSpotlight(false);
    }
  }, [currentStep, tourSteps]);

  useEffect(() => {
    updateSpotlightPosition();
    // Also update on resize
    window.addEventListener('resize', updateSpotlightPosition);
    return () => window.removeEventListener('resize', updateSpotlightPosition);
  }, [updateSpotlightPosition]);

  const handleNext = () => {
    if (currentStep < tourSteps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleComplete = () => {
    // Celebration confetti
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff']
    });
    
    setIsVisible(false);
    localStorage.setItem('onboarding_completed', 'true');
    localStorage.setItem('onboarding_completed_at', new Date().toISOString());
    onComplete();
  };

  const handleSkip = () => {
    setIsVisible(false);
    localStorage.setItem('onboarding_completed', 'true');
    localStorage.setItem('onboarding_completed_at', new Date().toISOString());
    onComplete();
  };

  if (!isVisible) return null;

  const currentTourStep = tourSteps[currentStep];
  const progressPercent = ((currentStep + 1) / tourSteps.length) * 100;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center animate-fade-in">
      {/* Dark overlay with spotlight cutout */}
      <div className="absolute inset-0 bg-background/90 backdrop-blur-sm" />
      
      {/* Spotlight effect */}
      {showSpotlight && spotlightPosition && (
        <>
          {/* Spotlight glow */}
          <div
            className="absolute z-[101] pointer-events-none transition-all duration-500 ease-out"
            style={{
              top: spotlightPosition.top,
              left: spotlightPosition.left,
              width: spotlightPosition.width,
              height: spotlightPosition.height,
              borderRadius: '12px',
              boxShadow: `0 0 0 9999px rgba(0, 0, 0, 0.85), 
                          0 0 40px 10px hsl(var(--primary) / 0.5),
                          inset 0 0 20px 5px hsl(var(--primary) / 0.3)`,
              border: '3px solid hsl(var(--primary))',
              animation: 'pulse 2s ease-in-out infinite'
            }}
          />
          
          {/* Pointer arrow */}
          <div
            className="absolute z-[102] pointer-events-none transition-all duration-500 ease-out"
            style={{
              top: spotlightPosition.top + spotlightPosition.height + 8,
              left: spotlightPosition.left + spotlightPosition.width / 2 - 20,
            }}
          >
            <div className="flex flex-col items-center animate-bounce">
              <MapPin className="w-10 h-10 text-primary drop-shadow-lg" />
              <span className="text-xs font-medium text-primary mt-1 whitespace-nowrap bg-background/80 px-2 py-0.5 rounded-full">
                {t('tour.here', 'Ở đây!')}
              </span>
            </div>
          </div>
        </>
      )}
      
      {/* Animated background blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      <Card className="relative z-[103] w-full max-w-lg mx-4 p-0 overflow-hidden animate-scale-in shadow-2xl">
        {/* Skip button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 right-4 z-10 hover:bg-white/20 text-white"
          onClick={handleSkip}
        >
          <X className="w-5 h-5" />
        </Button>

        {/* Progress bar */}
        <div className="absolute top-0 left-0 right-0 z-10">
          <Progress value={progressPercent} className="h-1 rounded-none bg-white/20" />
        </div>

        {/* Step counter */}
        <div className="absolute top-4 left-4 z-10 flex items-center gap-2 text-white/80 text-sm">
          <span className="bg-white/20 px-2 py-0.5 rounded-full">
            {currentStep + 1} / {tourSteps.length}
          </span>
        </div>

        {/* Gradient header */}
        <div className={`bg-gradient-to-r ${currentTourStep.color} p-8 pt-12 text-white`}>
          <div className="flex justify-center mb-4">
            <div className="relative">
              <div className="p-4 bg-white/20 rounded-2xl backdrop-blur-sm">
                {currentTourStep.icon}
              </div>
              {/* Ripple effect */}
              <div className="absolute inset-0 rounded-2xl animate-ping bg-white/10" style={{ animationDuration: '2s' }} />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-center">
            {currentTourStep.title}
          </h2>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          <p className="text-center text-muted-foreground leading-relaxed">
            {currentTourStep.description}
          </p>

          {/* Feature checklist preview */}
          <div className="flex flex-wrap justify-center gap-2">
            {tourSteps.slice(1).map((step, index) => (
              <div
                key={index}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all ${
                  index < currentStep
                    ? 'bg-primary/20 text-primary'
                    : index === currentStep - 1
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {index < currentStep ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : null}
                <span>{step.title.split(' ').slice(0, 2).join(' ')}</span>
              </div>
            ))}
          </div>

          {/* Progress dots */}
          <div className="flex justify-center gap-2">
            {tourSteps.map((_, index) => (
              <button
                key={index}
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  index === currentStep 
                    ? 'bg-primary w-8' 
                    : index < currentStep 
                      ? 'bg-primary/50 w-2.5' 
                      : 'bg-muted w-2.5'
                }`}
                onClick={() => setCurrentStep(index)}
              />
            ))}
          </div>

          {/* Navigation buttons */}
          <div className="flex gap-3">
            {currentStep > 0 && (
              <Button 
                variant="outline" 
                onClick={handlePrev}
                className="flex-1"
              >
                <ChevronLeft className="w-4 h-4 mr-2" />
                {t('tour.prev', 'Trước')}
              </Button>
            )}
            
            <Button 
              onClick={handleNext}
              className={`flex-1 bg-gradient-to-r ${currentTourStep.color} hover:opacity-90 text-white border-0`}
            >
              {currentStep === tourSteps.length - 1 ? (
                <>
                  <Rocket className="w-4 h-4 mr-2" />
                  {t('tour.start', 'Bắt đầu ngay!')}
                </>
              ) : (
                <>
                  {t('tour.next', 'Tiếp theo')}
                  <ChevronRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default OnboardingTour;
