import { Card } from "@/components/ui/card";
import { Sparkles } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PiSignInButton } from "@/components/PiSignInButton";

// Feature highlights for new users
const featureHighlights = [
  {
    icon: '🎨',
    title: 'Phục hồi ảnh cũ',
    description: 'Biến ảnh mờ thành sắc nét'
  },
  {
    icon: '✨',
    title: 'Hiệu ứng AI trending',
    description: 'Ghibli, Anime, 3D và hơn thế'
  },
  {
    icon: '💑',
    title: 'Ảnh đôi AI',
    description: 'Ghép ảnh lãng mạn cho cặp đôi'
  },
  {
    icon: '🎁',
    title: 'Thưởng hàng ngày',
    description: 'Đăng nhập nhận credits miễn phí'
  }
];

export default function Auth() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [activeFeature, setActiveFeature] = useState(0);
  const [searchParams] = useSearchParams();
  const inviteCode = searchParams.get('ref')?.trim().toUpperCase();
  const referralCode = inviteCode && /^[A-Z0-9]{8}$/.test(inviteCode) ? inviteCode : undefined;

  // Auto-rotate feature highlights
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveFeature(prev => (prev + 1) % featureHighlights.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Redirect if already authenticated
  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-950 via-background to-fuchsia-950 flex items-center justify-center px-4 py-8 overflow-hidden">
      {/* Animated background effects */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-gradient-to-r from-violet-500/30 to-fuchsia-500/30 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-gradient-to-r from-cyan-500/20 to-blue-500/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-0 w-[300px] h-[300px] bg-gradient-to-r from-pink-500/20 to-rose-500/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }} />
        <div className="absolute top-1/4 right-0 w-[350px] h-[350px] bg-gradient-to-r from-amber-500/15 to-orange-500/15 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '0.5s' }} />
        
        {/* Floating particles */}
        <div className="absolute top-1/3 left-1/3 w-2 h-2 bg-primary/50 rounded-full animate-bounce" style={{ animationDuration: '3s' }} />
        <div className="absolute top-2/3 right-1/3 w-3 h-3 bg-accent/50 rounded-full animate-bounce" style={{ animationDuration: '4s', animationDelay: '1s' }} />
        <div className="absolute bottom-1/4 left-1/2 w-2 h-2 bg-cta/50 rounded-full animate-bounce" style={{ animationDuration: '2.5s', animationDelay: '0.5s' }} />
      </div>

      <div className="relative z-10 w-full max-w-5xl flex flex-col lg:flex-row gap-8 items-center">
        {/* Left side - Feature showcase (hidden on mobile) */}
        <div className="hidden lg:flex flex-col flex-1 space-y-8 text-white">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-2xl">
                <Sparkles className="w-10 h-10" />
              </div>
              <h1 className="text-4xl font-bold">Pegasus AI</h1>
            </div>
            <p className="text-xl text-white/80 max-w-md">
              Nền tảng chỉnh sửa ảnh AI #1 Việt Nam với hàng triệu người dùng tin tưởng
            </p>
          </div>

          {/* Animated feature cards */}
          <div className="space-y-4">
            {featureHighlights.map((feature, index) => (
              <div
                key={index}
                className={`p-4 rounded-2xl border transition-all duration-500 cursor-pointer ${
                  activeFeature === index
                    ? 'bg-white/15 border-white/30 scale-105 shadow-lg shadow-primary/20'
                    : 'bg-white/5 border-white/10 hover:bg-white/10'
                }`}
                onClick={() => setActiveFeature(index)}
              >
                <div className="flex items-center gap-4">
                  <span className="text-3xl">{feature.icon}</span>
                  <div>
                    <h3 className="font-semibold text-lg">{feature.title}</h3>
                    <p className="text-sm text-white/70">{feature.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Stats */}
          <div className="flex gap-8 pt-4">
            <div className="text-center">
              <p className="text-3xl font-bold bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">1M+</p>
              <p className="text-sm text-white/60">Ảnh đã xử lý</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">50K+</p>
              <p className="text-sm text-white/60">Người dùng</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold bg-gradient-to-r from-pink-400 to-rose-400 bg-clip-text text-transparent">100+</p>
              <p className="text-sm text-white/60">Hiệu ứng AI</p>
            </div>
          </div>
        </div>

        {/* Right side - Auth form */}
        <Card className="w-full max-w-md p-8 space-y-6 animate-scale-in bg-background/95 backdrop-blur-xl border-white/10 shadow-2xl shadow-primary/10">
          {/* Logo & Title */}
          <div className="text-center space-y-4">
            <div className="flex justify-center lg:hidden">
              <div className="relative">
                <div className="p-4 bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-2xl">
                  <Sparkles className="w-12 h-12 text-white" />
                </div>
                <div className="absolute inset-0 bg-primary/30 blur-xl rounded-full animate-pulse" />
              </div>
            </div>
            
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500 bg-clip-text text-transparent">
                {t('auth.welcome', 'Chào mừng bạn!')}
              </h1>
              <p className="text-muted-foreground mt-2">
                {t('auth.subtitle', 'Đăng nhập để trải nghiệm công nghệ AI')}
              </p>
            </div>
          </div>

          {/* Mobile feature highlight */}
          <div className="lg:hidden">
            <div className="p-4 rounded-xl bg-gradient-to-r from-violet-500/10 to-fuchsia-500/10 border border-primary/20">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{featureHighlights[activeFeature].icon}</span>
                <div>
                  <p className="font-medium text-sm">{featureHighlights[activeFeature].title}</p>
                  <p className="text-xs text-muted-foreground">{featureHighlights[activeFeature].description}</p>
                </div>
              </div>
              <div className="flex justify-center gap-1.5 mt-3">
                {featureHighlights.map((_, index) => (
                  <div
                    key={index}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      index === activeFeature ? 'w-6 bg-primary' : 'w-2 bg-primary/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {referralCode && (
            <p role="status" className="text-sm text-center text-primary">
              Mã giới thiệu: {referralCode}. Thưởng được áp dụng khi tạo tài khoản Pi mới thành công.
            </p>
          )}
          <PiSignInButton referralCode={referralCode} />

          <p className="text-xs text-center text-muted-foreground">
            Bằng cách đăng nhập, bạn đồng ý với{' '}
            <Link to="/terms-of-service" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">
              Điều khoản dịch vụ
            </Link>
            {' '}và{' '}
            <Link to="/privacy-policy" className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">
              Chính sách quyền riêng tư
            </Link>.
          </p>
        </Card>
      </div>
    </div>
  );
}
