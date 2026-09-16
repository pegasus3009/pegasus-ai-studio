import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { PiSignInButton } from "@/components/PiSignInButton";

// Function to trigger celebration confetti
const triggerConfetti = () => {
  const duration = 3000;
  const animationEnd = Date.now() + duration;
  const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 9999 };

  const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

  const interval = setInterval(() => {
    const timeLeft = animationEnd - Date.now();

    if (timeLeft <= 0) {
      return clearInterval(interval);
    }

    const particleCount = 50 * (timeLeft / duration);

    // Left side confetti
    confetti({
      ...defaults,
      particleCount,
      origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
      colors: ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff', '#5f27cd']
    });

    // Right side confetti
    confetti({
      ...defaults,
      particleCount,
      origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
      colors: ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff', '#5f27cd']
    });
  }, 250);
};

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
  const { signInWithGoogle, signIn, signUp, resetPassword, user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isResetLoading, setIsResetLoading] = useState(false);
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [formStartTime, setFormStartTime] = useState<number>(0);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [activeFeature, setActiveFeature] = useState(0);

  // Auto-rotate feature highlights
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveFeature(prev => (prev + 1) % featureHighlights.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Check for referral code in URL
  useEffect(() => {
    const refCode = searchParams.get('ref');
    if (refCode) {
      setReferralCode(refCode);
      toast.success(t('auth.referral_applied', 'Referral code applied: {code}').replace('{code}', refCode));
    }
  }, [searchParams, t]);

  // Set form start time for bot detection
  useEffect(() => {
    setFormStartTime(Date.now());
  }, []);

  // Redirect if already authenticated
  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await signIn(email, password);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Bot detection: honeypot field
    if (honeypot) {
      console.log('Bot detected: honeypot filled');
      toast.error(t('auth.error_occurred', 'An error occurred. Please try again.'));
      return;
    }

    // Bot detection: time-based check (must take at least 3 seconds)
    const timeTaken = Date.now() - formStartTime;
    if (timeTaken < 3000) {
      console.log('Bot detected: form submitted too quickly');
      toast.error(t('auth.fill_carefully', 'Please fill out the form more carefully.'));
      return;
    }
    
    if (!acceptedTerms) {
      toast.error(t('auth.must_accept_terms', 'You must agree to the Terms of Service and Privacy Policy to sign up'));
      return;
    }
    
    setIsLoading(true);
    try {
      // Pass referral code to signUp function to store in user metadata
      const result = await signUp(email, password, referralCode || undefined);
      
      // Check if email confirmation is required
      if (result?.data?.user && !result.data.session) {
        setPendingVerification(true);
        
        // Trigger celebration confetti
        triggerConfetti();
        
        const message = referralCode 
          ? t('auth.verify_email_referral', 'Please check your email to verify your account!')
          : t('auth.verify_email', 'Please check your email to verify your account!');
        toast.success('🎉 ' + message, {
          duration: 8000,
        });
        setEmail('');
        setPassword('');
        setIsLoading(false);
        return;
      }
      
      setEmail('');
      setPassword('');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsResetLoading(true);
    try {
      await resetPassword(resetEmail);
      setResetEmail('');
      setIsResetDialogOpen(false);
    } finally {
      setIsResetLoading(false);
    }
  };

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

        {/* Auth Forms */}
        <Tabs defaultValue="signin" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Đăng nhập</TabsTrigger>
            <TabsTrigger value="signup">Đăng ký</TabsTrigger>
          </TabsList>
          
          <TabsContent value="signin" className="space-y-4">
            <form onSubmit={handleEmailSignIn} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="signin-email">Email</Label>
                <Input
                  id="signin-email"
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="signin-password">Mật khẩu</Label>
                  <Dialog open={isResetDialogOpen} onOpenChange={setIsResetDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="link" className="h-auto p-0 text-xs text-primary">
                        Quên mật khẩu?
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Đặt lại mật khẩu</DialogTitle>
                        <DialogDescription>
                          Nhập email của bạn và chúng tôi sẽ gửi cho bạn liên kết để đặt lại mật khẩu.
                        </DialogDescription>
                      </DialogHeader>
                      <form onSubmit={handleResetPassword} className="space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="reset-email">Email</Label>
                          <Input
                            id="reset-email"
                            type="email"
                            placeholder="your@email.com"
                            value={resetEmail}
                            onChange={(e) => setResetEmail(e.target.value)}
                            required
                          />
                        </div>
                        <Button
                          type="submit"
                          className="w-full"
                          disabled={isResetLoading}
                        >
                          {isResetLoading ? 'Đang gửi...' : 'Gửi email đặt lại'}
                        </Button>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
                <Input
                  id="signin-password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button
                type="submit"
                size="lg"
                className="w-full bg-gradient-primary hover:opacity-90 transition-opacity"
                disabled={isLoading}
              >
                {isLoading ? 'Đang đăng nhập...' : 'Đăng nhập'}
              </Button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Hoặc</span>
              </div>
            </div>

            <Button
              onClick={signInWithGoogle}
              variant="outline"
              size="lg"
              className="w-full"
            >
              <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Tiếp tục với Google
            </Button>

            <PiSignInButton />
          </TabsContent>

          <TabsContent value="signup" className="space-y-4">
            {pendingVerification && (
              <div className="bg-accent/10 border border-accent/20 p-4 rounded-lg">
                <p className="font-semibold text-accent">📧 Xác nhận email</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Chúng tôi đã gửi email xác nhận đến địa chỉ của bạn. Vui lòng kiểm tra hộp thư và nhấp vào liên kết để kích hoạt tài khoản.
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Không nhận được email? Kiểm tra thư mục spam hoặc thử đăng ký lại.
                </p>
              </div>
            )}
            {referralCode && (
              <div className="bg-primary/10 border border-primary/20 p-3 rounded-lg text-sm">
                <p className="font-semibold text-primary">🎁 Mã giới thiệu: {referralCode}</p>
                <p className="text-muted-foreground text-xs mt-1">Bạn sẽ nhận 5 ảnh miễn phí khi đăng ký!</p>
              </div>
            )}
            <form onSubmit={handleEmailSignUp} className="space-y-4">
              {/* Honeypot field - hidden from users */}
              <div style={{ position: 'absolute', left: '-9999px' }} aria-hidden="true">
                <Input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="signup-email">Email</Label>
                <Input
                  id="signup-email"
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="signup-password">Mật khẩu</Label>
                <Input
                  id="signup-password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
              
              <div className="flex items-start space-x-2">
                <Checkbox 
                  id="terms" 
                  checked={acceptedTerms}
                  onCheckedChange={(checked) => setAcceptedTerms(checked as boolean)}
                  required
                />
                <label
                  htmlFor="terms"
                  className="text-sm text-muted-foreground leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Tôi đồng ý với{' '}
                  <Link to="/terms-of-service" className="text-primary hover:underline" target="_blank">
                    Điều khoản dịch vụ
                  </Link>
                  {' '}và{' '}
                  <Link to="/privacy-policy" className="text-primary hover:underline" target="_blank">
                    Chính sách bảo mật
                  </Link>
                </label>
              </div>
              
              <Button
                type="submit"
                size="lg"
                className="w-full bg-gradient-primary hover:opacity-90 transition-opacity"
                disabled={isLoading || !acceptedTerms}
              >
                {isLoading ? 'Đang đăng ký...' : 'Đăng ký'}
              </Button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">Hoặc</span>
              </div>
            </div>

            <Button
              onClick={signInWithGoogle}
              variant="outline"
              size="lg"
              className="w-full"
            >
              <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Tiếp tục với Google
            </Button>

            <PiSignInButton />
          </TabsContent>
        </Tabs>

        <div className="space-y-2">
          <p className="text-xs text-center text-muted-foreground">
            💡 Bạn có thể đăng ký bằng email và sau đó đăng nhập bằng Google nếu cùng địa chỉ email
          </p>
          <p className="text-xs text-center text-muted-foreground">
            Bằng cách đăng nhập, bạn đồng ý với Điều khoản dịch vụ và Chính sách quyền riêng tư của chúng tôi
          </p>
        </div>
        </Card>
      </div>
    </div>
  );
}
