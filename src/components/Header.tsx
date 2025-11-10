import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles, Menu, User, LogOut, Crown, Zap, Users, Shield, Wand2, History, Copy, Image as ImageIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { useDailyQuota } from "@/hooks/useDailyQuota";
import { useLanguage } from "@/contexts/LanguageContext";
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
  const { t, language } = useLanguage();
  const [isAdmin, setIsAdmin] = useState(false);
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [workInProgress, setWorkInProgress] = useState({
    editor: false,
    restoration: false,
    trends: false
  });

  const megaMenuContent = {
    editor: {
      title: t('features.title', 'Create with AI'),
      description: t('features.description', 'Intelligent AI-powered photo editing tools'),
      icon: Wand2,
      color: "feature-enhance",
      features: [
        { icon: Copy, name: t('features.remix_style', 'Style Remix'), desc: t('features.remix_style_desc', 'Apply unique artistic styles'), link: '/editor?tab=remix', color: 'feature-remix' },
        { icon: Wand2, name: t('features.restore_photo', 'Photo Restoration'), desc: t('features.restore_photo_desc', 'Restore and colorize old photos'), link: '/editor?tab=restoration', color: 'feature-restoration' },
        { icon: Sparkles, name: t('features.trend_photo', 'Trend Photos'), desc: t('features.trend_photo_desc', 'Trending photo styles'), link: '/editor?tab=trends', color: 'feature-trends' },
        { icon: ImageIcon, name: t('features.id_photo', 'ID Photos'), desc: t('features.id_photo_desc', 'Create professional ID photos'), link: '/editor?tab=id-photo', color: 'feature-id-photo' }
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

      try {
        const { data, error } = await supabase
          .rpc('has_role', { _user_id: user.id, _role: 'admin' });

        if (error) {
          console.error('Error checking admin role:', error);
          setIsAdmin(false);
          return;
        }

        setIsAdmin(data || false);
      } catch (error) {
        console.error('Exception checking admin role:', error);
        setIsAdmin(false);
      }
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
              <button 
                className="px-3 py-2 text-sm font-medium text-foreground hover:text-[hsl(var(--feature-enhance))] transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50 relative"
              >
                <Wand2 className="w-4 h-4" />
                {t('nav.create_with_ai', 'Create with AI')}
                {workInProgress.editor && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-[hsl(var(--feature-enhance))] rounded-full animate-pulse" />
                )}
              </button>
              
              {/* Mega Menu */}
              {hoveredMenu === 'editor' && (
                <div 
                  className="absolute top-full left-0 mt-2 w-[480px] z-50 animate-fade-in"
                  onMouseEnter={() => setHoveredMenu('editor')}
                  onMouseLeave={() => setHoveredMenu(null)}
                >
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
                      {megaMenuContent.editor.features.map((feature, idx) => {
                        const colorVar = `hsl(var(--${feature.color}))`;
                        return (
                          <Link 
                            key={idx} 
                            to={feature.link}
                            className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-all cursor-pointer group border border-transparent hover:shadow-md"
                            style={{
                              borderColor: 'transparent',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = colorVar;
                              e.currentTarget.style.borderWidth = '1px';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = 'transparent';
                            }}
                          >
                            <div 
                              className="p-2 rounded-md transition-colors"
                              style={{
                                backgroundColor: `${colorVar.replace(')', ' / 0.1)')}`
                              }}
                            >
                              <feature.icon 
                                className="w-5 h-5" 
                                style={{ color: colorVar }}
                              />
                            </div>
                            <div className="flex-1">
                              <p className="font-medium text-sm mb-0.5">{feature.name}</p>
                              <p className="text-xs text-muted-foreground leading-relaxed">{feature.desc}</p>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </Card>
                </div>
              )}
            </div>

            {/* Other menu items */}
            <Link to="/history" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
              <History className="w-4 h-4" />
              {t('nav.history', 'History')}
            </Link>
            {user && !isPremium && remaining === 0 && (
              <Link to="/premium" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
                <Crown className="w-4 h-4" />
                {t('nav.premium', 'Premium')}
              </Link>
            )}
            {user && (
              <Link to="/referral" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
                <Users className="w-4 h-4" />
                {t('nav.referral', 'Referral')}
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
                  {t('nav.admin_panel', 'Admin Panel')}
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
                        ? t('tooltip.unlimited_quota', 'Unlimited quota - View statistics')
                        : extraQuota > 0
                        ? t('tooltip.quota_remaining', `${remaining} images left today (${Math.max(0, dailyLimit - usage)} free + ${extraQuota} purchased)`)
                        : t('tooltip.quota_free', `${remaining}/${dailyLimit} free images left today`)}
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
                          {t('menu.upgrade_premium', 'Upgrade to Premium')}
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem asChild>
                    <Link to="/referral" className="cursor-pointer">
                      <Users className="w-4 h-4 mr-2" />
                      {t('menu.refer_friends', 'Refer Friends')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/profile" className="cursor-pointer">
                      <User className="w-4 h-4 mr-2" />
                      {t('menu.profile_settings', 'Profile Settings')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut} className="cursor-pointer text-destructive">
                    <LogOut className="w-4 h-4 mr-2" />
                    {t('nav.sign_out', 'Sign Out')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link to="/auth">
                  <Button variant="ghost" size="sm">
                    {t('nav.sign_in', 'Sign In')}
                  </Button>
                </Link>
                <Link to="/auth">
                  <Button size="sm" className="bg-gradient-primary hover:opacity-90 transition-opacity">
                    {t('nav.get_started', 'Get Started')}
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
                {t('nav.create_with_ai', 'Create with AI')}
                {(workInProgress.editor || workInProgress.restoration || workInProgress.trends) && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-[hsl(var(--feature-enhance))] rounded-full animate-pulse" />
                )}
              </Link>
              <Link to="/history" className="text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50">
                {t('nav.history', 'History')}
              </Link>
              {user && !isPremium && remaining === 0 && (
                <Link to="/premium" className="text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50">
                  <Crown className="w-4 h-4" />
                  {t('nav.premium', 'Premium')}
                </Link>
              )}
              {user && (
                <Link to="/referral" className="text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 p-2 rounded-md hover:bg-muted/50">
                  <Users className="w-4 h-4" />
                  {t('nav.referral', 'Referral')}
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
                          {t('nav.admin_panel', 'Admin Panel')}
                        </Button>
                      </Link>
                    )}
                    <Link to="/profile">
                      <Button variant="ghost" size="sm" className="w-full justify-start">
                        <User className="w-4 h-4 mr-2" />
                        {t('nav.profile', 'Profile')}
                      </Button>
                    </Link>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="w-full justify-start text-destructive"
                      onClick={signOut}
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      {t('nav.sign_out', 'Sign Out')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Link to="/auth">
                      <Button variant="ghost" size="sm" className="w-full">
                        {t('nav.sign_in', 'Sign In')}
                      </Button>
                    </Link>
                    <Link to="/auth">
                      <Button size="sm" className="w-full bg-gradient-primary hover:opacity-90 transition-opacity">
                        {t('nav.get_started', 'Get Started')}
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
