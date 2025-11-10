import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles, Menu, User, LogOut, Crown, Zap, Users, Shield, Wand2, History, Copy, Image as ImageIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { useDailyQuota } from "@/hooks/useDailyQuota";
import { Badge } from "@/components/ui/badge";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const Header = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { isPremium } = useSubscription();
  const { usage, remaining, dailyLimit, extraQuota, loading: quotaLoading } = useDailyQuota();
  const [isAdmin, setIsAdmin] = useState(false);
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [workInProgress, setWorkInProgress] = useState({
    editor: false,
    restoration: false,
    trends: false
  });

  const megaMenuContent = {
    editor: {
      title: "Sáng tạo với AI",
      description: "Công cụ chỉnh sửa ảnh thông minh với AI",
      icon: Wand2,
      color: "feature-enhance",
      features: [
        { icon: Wand2, name: "AI Enhance", desc: "Nâng cao chất lượng ảnh tự động" },
        { icon: Copy, name: "Bắt chước phong cách", desc: "Áp dụng phong cách từ ảnh mẫu" },
        { icon: ImageIcon, name: "Ảnh thẻ CCCD", desc: "Tạo ảnh thẻ chuyên nghiệp" },
      ]
    },
    restoration: {
      title: "Phục hồi ảnh cũ",
      description: "Khôi phục và làm mới ảnh cũ, hư hỏng",
      icon: History,
      color: "primary",
      features: [
        { icon: Wand2, name: "Tự động phục hồi", desc: "AI phát hiện và sửa lỗi" },
        { icon: Sparkles, name: "Tô màu ảnh đen trắng", desc: "Thêm màu sắc tự nhiên" },
        { icon: ImageIcon, name: "Tăng độ nét", desc: "Làm rõ chi tiết ảnh" },
      ]
    },
    trends: {
      title: "Ảnh theo trend",
      description: "Áp dụng phong cách và xu hướng hot nhất",
      icon: Sparkles,
      color: "feature-card",
      features: [
        { icon: Sparkles, name: "Thư viện trend", desc: "Hàng trăm phong cách đa dạng" },
        { icon: Wand2, name: "Tự động phân tích", desc: "AI gợi ý phong cách phù hợp" },
        { icon: Copy, name: "Lưu phong cách", desc: "Lưu và tái sử dụng" },
      ]
    }
  };

  useEffect(() => {
    // Check for work in progress on mount and update periodically
    const checkWorkInProgress = () => {
      const hasEditorWork = !!(sessionStorage.getItem('editor_selected') || 
                               sessionStorage.getItem('editor_processed'));
      const hasRestorationWork = !!(sessionStorage.getItem('restoration_original') || 
                                    sessionStorage.getItem('restoration_restored'));
      const hasTrendsWork = !!sessionStorage.getItem('trends_uploaded');

      setWorkInProgress({
        editor: hasEditorWork,
        restoration: hasRestorationWork,
        trends: hasTrendsWork
      });
    };

    checkWorkInProgress();
    
    // Check periodically for changes
    const interval = setInterval(checkWorkInProgress, 2000);
    
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const checkAdminRole = async () => {
      if (!user) {
        setIsAdmin(false);
        return;
      }

      const { data } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .maybeSingle();

      setIsAdmin(!!data);
    };

    checkAdminRole();
  }, [user]);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="relative">
              <Sparkles className="w-8 h-8 text-primary transition-transform group-hover:scale-110" />
              <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-glow-pulse" />
            </div>
            <span className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent">
              Pegasus AI
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {/* Sáng tạo với AI */}
            <div 
              className="relative"
              onMouseEnter={() => setHoveredMenu('editor')}
              onMouseLeave={() => setHoveredMenu(null)}
            >
              <Link 
                to="/editor" 
                className="px-3 py-2 text-sm font-medium text-foreground hover:text-[hsl(var(--feature-enhance))] transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50 relative"
              >
                <Wand2 className="w-4 h-4" />
                Sáng tạo với AI
                {workInProgress.editor && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-[hsl(var(--feature-enhance))] rounded-full animate-pulse" />
                )}
              </Link>
              
              {/* Mega Menu */}
              {hoveredMenu === 'editor' && (
                <div className="absolute top-full left-0 mt-2 w-[480px] z-50 animate-fade-in">
                  <Card className="p-6 shadow-2xl border-2 border-[hsl(var(--feature-enhance))]/20">
                    <div className="flex gap-4 mb-4">
                      <div className="p-3 rounded-xl bg-[hsl(var(--feature-enhance))]/10">
                        <Wand2 className="w-8 h-8 text-[hsl(var(--feature-enhance))]" />
                      </div>
                      <div>
                        <h3 className="font-bold text-lg mb-1">{megaMenuContent.editor.title}</h3>
                        <p className="text-sm text-muted-foreground">{megaMenuContent.editor.description}</p>
                      </div>
                    </div>
                    <div className="grid gap-3">
                      {megaMenuContent.editor.features.map((feature, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                          <feature.icon className="w-5 h-5 text-[hsl(var(--feature-enhance))] mt-0.5" />
                          <div>
                            <p className="font-medium text-sm">{feature.name}</p>
                            <p className="text-xs text-muted-foreground">{feature.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}
            </div>

            {/* Phục hồi ảnh cũ */}
            <div 
              className="relative"
              onMouseEnter={() => setHoveredMenu('restoration')}
              onMouseLeave={() => setHoveredMenu(null)}
            >
              <Link 
                to="/restoration" 
                className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50 relative"
              >
                <History className="w-4 h-4" />
                Phục hồi ảnh cũ
                {workInProgress.restoration && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full animate-pulse" />
                )}
              </Link>
              
              {hoveredMenu === 'restoration' && (
                <div className="absolute top-full left-0 mt-2 w-[480px] z-50 animate-fade-in">
                  <Card className="p-6 shadow-2xl border-2 border-primary/20">
                    <div className="flex gap-4 mb-4">
                      <div className="p-3 rounded-xl bg-primary/10">
                        <History className="w-8 h-8 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-bold text-lg mb-1">{megaMenuContent.restoration.title}</h3>
                        <p className="text-sm text-muted-foreground">{megaMenuContent.restoration.description}</p>
                      </div>
                    </div>
                    <div className="grid gap-3">
                      {megaMenuContent.restoration.features.map((feature, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                          <feature.icon className="w-5 h-5 text-primary mt-0.5" />
                          <div>
                            <p className="font-medium text-sm">{feature.name}</p>
                            <p className="text-xs text-muted-foreground">{feature.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}
            </div>

            {/* Ảnh theo trend */}
            <div 
              className="relative"
              onMouseEnter={() => setHoveredMenu('trends')}
              onMouseLeave={() => setHoveredMenu(null)}
            >
              <Link 
                to="/trends" 
                className="px-3 py-2 text-sm font-medium text-foreground hover:text-[hsl(var(--feature-card))] transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50 relative"
              >
                <Sparkles className="w-4 h-4" />
                Ảnh theo trend
                {workInProgress.trends && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-[hsl(var(--feature-card))] rounded-full animate-pulse" />
                )}
              </Link>
              
              {hoveredMenu === 'trends' && (
                <div className="absolute top-full left-0 mt-2 w-[480px] z-50 animate-fade-in">
                  <Card className="p-6 shadow-2xl border-2 border-[hsl(var(--feature-card))]/20">
                    <div className="flex gap-4 mb-4">
                      <div className="p-3 rounded-xl bg-[hsl(var(--feature-card))]/10">
                        <Sparkles className="w-8 h-8 text-[hsl(var(--feature-card))]" />
                      </div>
                      <div>
                        <h3 className="font-bold text-lg mb-1">{megaMenuContent.trends.title}</h3>
                        <p className="text-sm text-muted-foreground">{megaMenuContent.trends.description}</p>
                      </div>
                    </div>
                    <div className="grid gap-3">
                      {megaMenuContent.trends.features.map((feature, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                          <feature.icon className="w-5 h-5 text-[hsl(var(--feature-card))] mt-0.5" />
                          <div>
                            <p className="font-medium text-sm">{feature.name}</p>
                            <p className="text-xs text-muted-foreground">{feature.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}
            </div>

            {/* Other menu items */}
            <Link to="/history" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
              <History className="w-4 h-4" />
              Lịch sử
            </Link>
            {user && !isPremium && remaining === 0 && (
              <Link to="/premium" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
                <Crown className="w-4 h-4" />
                Premium
              </Link>
            )}
            {user && (
              <Link to="/referral" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
                <Users className="w-4 h-4" />
                Giới thiệu
              </Link>
            )}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-3">
            {isAdmin && (
              <Link to="/admin">
                <Button 
                  size="sm" 
                  className="bg-[hsl(var(--admin))] hover:bg-[hsl(var(--admin))]/90 text-[hsl(var(--admin-foreground))] shadow-lg hover:shadow-[0_0_24px_hsl(var(--admin-glow)/0.5)] transition-all"
                >
                  <Shield className="h-4 w-4 mr-2" />
                  Admin Panel
                </Button>
              </Link>
            )}
            {user && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link to={isPremium ? "/quota-dashboard" : "/topup"}>
                      <Button variant="outline" size="sm" className="gap-2">
                        <Zap className="h-4 w-4" />
                        {quotaLoading ? (
                          <Skeleton className="h-4 w-12" />
                        ) : isPremium ? (
                          "∞"
                        ) : (
                          `${remaining}/${dailyLimit}${extraQuota > 0 ? `+${extraQuota}` : ''}`
                        )}
                      </Button>
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>
                      {isPremium 
                        ? "Quota không giới hạn - Xem thống kê" 
                        : extraQuota > 0
                        ? `Còn ${remaining} ảnh hôm nay (${Math.max(0, dailyLimit - usage)} miễn phí + ${extraQuota} đã mua)`
                        : `Còn ${remaining}/${dailyLimit} ảnh miễn phí hôm nay`}
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
            <LanguageSelector />
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2">
                    {user.user_metadata?.avatar_url ? (
                      <img
                        src={user.user_metadata.avatar_url}
                        alt="Avatar"
                        className="w-6 h-6 rounded-full"
                      />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                    <span className="max-w-[100px] truncate">
                      {user.user_metadata?.full_name || user.email}
                    </span>
                    {isPremium && (
                      <Badge variant="default" className="ml-1 bg-gradient-primary text-xs">
                        <Crown className="w-3 h-3" />
                      </Badge>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {!isPremium && remaining === 0 && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link to="/premium" className="cursor-pointer text-primary font-medium">
                          <Crown className="w-4 h-4 mr-2" />
                          Nâng cấp Premium
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem asChild>
                    <Link to="/referral" className="cursor-pointer">
                      <Users className="w-4 h-4 mr-2" />
                      Giới thiệu bạn bè
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/profile" className="cursor-pointer">
                      <User className="w-4 h-4 mr-2" />
                      Profile Settings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut} className="cursor-pointer text-destructive">
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link to="/auth">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/auth">
                  <Button size="sm" className="bg-gradient-primary hover:opacity-90 transition-opacity">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-border animate-fade-in">
            <nav className="flex flex-col gap-3">
              <Link to="/editor" className="text-sm font-medium text-foreground hover:text-[hsl(var(--feature-enhance))] transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 relative">
                <Wand2 className="w-4 h-4" />
                Sáng tạo với AI
                {workInProgress.editor && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-[hsl(var(--feature-enhance))] rounded-full animate-pulse" />
                )}
              </Link>
              <Link to="/restoration" className="text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 relative">
                <History className="w-4 h-4" />
                Phục hồi ảnh cũ
                {workInProgress.restoration && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full animate-pulse" />
                )}
              </Link>
              <Link to="/trends" className="text-sm font-medium text-foreground hover:text-[hsl(var(--feature-card))] transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50 relative">
                <Sparkles className="w-4 h-4" />
                Ảnh theo trend
                {workInProgress.trends && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-[hsl(var(--feature-card))] rounded-full animate-pulse" />
                )}
              </Link>
              <Link to="/history" className="text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50">
                <History className="w-4 h-4" />
                Lịch sử
              </Link>
              {user && !isPremium && remaining === 0 && (
                <Link to="/premium" className="text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50">
                  <Crown className="w-4 h-4" />
                  Premium
                </Link>
              )}
              {user && (
                <Link to="/referral" className="text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50">
                  <Users className="w-4 h-4" />
                  Giới thiệu
                </Link>
              )}
              <div className="flex flex-col gap-2 pt-2 border-t border-border">
                <LanguageSelector />
                {user ? (
                  <>
                    {isAdmin && (
                      <Link to="/admin">
                        <Button 
                          size="sm" 
                          className="w-full bg-[hsl(var(--admin))] hover:bg-[hsl(var(--admin))]/90 text-[hsl(var(--admin-foreground))]"
                        >
                          <Shield className="w-4 h-4 mr-2" />
                          Admin Panel
                        </Button>
                      </Link>
                    )}
                    <Link to="/profile">
                      <Button variant="ghost" size="sm" className="w-full justify-start">
                        <User className="w-4 h-4 mr-2" />
                        Profile
                      </Button>
                    </Link>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="w-full justify-start text-destructive"
                      onClick={signOut}
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign Out
                    </Button>
                  </>
                ) : (
                  <>
                    <Link to="/auth">
                      <Button variant="ghost" size="sm" className="w-full">
                        Sign In
                      </Button>
                    </Link>
                    <Link to="/auth">
                      <Button size="sm" className="w-full bg-gradient-primary hover:opacity-90 transition-opacity">
                        Get Started
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
};
