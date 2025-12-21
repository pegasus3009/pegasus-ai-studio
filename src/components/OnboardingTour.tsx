import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
  Rocket
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import confetti from 'canvas-confetti';

interface TourStep {
  icon: React.ReactNode;
  title: string;
  description: string;
  color: string;
}

interface OnboardingTourProps {
  onComplete: () => void;
}

export const OnboardingTour = ({ onComplete }: OnboardingTourProps) => {
  const { t } = useLanguage();
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  const tourSteps: TourStep[] = [
    {
      icon: <Sparkles className="w-12 h-12" />,
      title: t('tour.welcome_title', 'Chào mừng đến với Pegasus AI! 🎉'),
      description: t('tour.welcome_desc', 'Nền tảng chỉnh sửa ảnh AI hàng đầu Việt Nam. Hãy để chúng tôi hướng dẫn bạn khám phá các tính năng tuyệt vời!'),
      color: 'from-violet-500 to-purple-600'
    },
    {
      icon: <Image className="w-12 h-12" />,
      title: t('tour.restoration_title', 'Phục hồi ảnh cũ'),
      description: t('tour.restoration_desc', 'Biến những bức ảnh cũ, mờ, hư hỏng thành ảnh sắc nét với công nghệ AI tiên tiến. Hoàn hảo cho ảnh gia đình, kỷ niệm.'),
      color: 'from-blue-500 to-cyan-500'
    },
    {
      icon: <Wand2 className="w-12 h-12" />,
      title: t('tour.effects_title', 'Hiệu ứng trending'),
      description: t('tour.effects_desc', 'Khám phá hàng trăm hiệu ứng AI độc đáo: Ghibli, Anime, 3D, Oil Painting và nhiều hơn nữa. Biến ảnh thường thành tác phẩm nghệ thuật!'),
      color: 'from-pink-500 to-rose-500'
    },
    {
      icon: <Palette className="w-12 h-12" />,
      title: t('tour.studio_title', 'Studio sáng tạo'),
      description: t('tour.studio_desc', 'Tạo ảnh từ mô tả văn bản, xóa nền, nâng cấp chất lượng, và nhiều công cụ chuyên nghiệp khác chờ bạn khám phá.'),
      color: 'from-orange-500 to-amber-500'
    },
    {
      icon: <Users className="w-12 h-12" />,
      title: t('tour.couple_title', 'Ảnh đôi AI'),
      description: t('tour.couple_desc', 'Ghép ảnh hai người vào cùng một khung hình với nhiều phong cách lãng mạn. Hoàn hảo cho các cặp đôi và bạn bè!'),
      color: 'from-red-500 to-pink-500'
    },
    {
      icon: <Gift className="w-12 h-12" />,
      title: t('tour.bonus_title', 'Nhận thưởng mỗi ngày'),
      description: t('tour.bonus_desc', 'Đăng nhập hàng ngày để nhận credits miễn phí, hoàn thành nhiệm vụ để kiếm XP và mở khóa huy hiệu đặc biệt!'),
      color: 'from-emerald-500 to-teal-500'
    }
  ];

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
    onComplete();
  };

  const handleSkip = () => {
    setIsVisible(false);
    localStorage.setItem('onboarding_completed', 'true');
    onComplete();
  };

  if (!isVisible) return null;

  const currentTourStep = tourSteps[currentStep];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-md animate-fade-in">
      {/* Animated background */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-cta/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
      </div>

      <Card className="relative w-full max-w-lg mx-4 p-0 overflow-hidden animate-scale-in">
        {/* Skip button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 right-4 z-10 hover:bg-background/50"
          onClick={handleSkip}
        >
          <X className="w-5 h-5" />
        </Button>

        {/* Gradient header */}
        <div className={`bg-gradient-to-r ${currentTourStep.color} p-8 text-white`}>
          <div className="flex justify-center mb-4">
            <div className="p-4 bg-white/20 rounded-2xl backdrop-blur-sm animate-bounce">
              {currentTourStep.icon}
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

          {/* Progress dots */}
          <div className="flex justify-center gap-2">
            {tourSteps.map((_, index) => (
              <button
                key={index}
                className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                  index === currentStep 
                    ? 'bg-primary w-8' 
                    : index < currentStep 
                      ? 'bg-primary/50' 
                      : 'bg-muted'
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
              className={`flex-1 bg-gradient-to-r ${currentTourStep.color} hover:opacity-90 text-white`}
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
