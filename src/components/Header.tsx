import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles, Menu, User, LogOut, Coins, Zap, Users, Shield, Wand2, History, Copy, Image as ImageIcon, Receipt, TrendingUp, Palette, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useDailyQuota } from "@/hooks/useDailyQuota";
import { useLanguage } from "@/contexts/LanguageContext";
import { Badge } from "@/components/ui/badge";
import { LanguageSelector } from "@/components/LanguageSelector";
import { CreditsDropdown } from "@/components/CreditsDropdown";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { NotificationBell } from "@/components/NotificationBell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export const Header = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, signOut } = useAuth();
  const { usage, remaining, dailyLimit, extraQuota, loading: quotaLoading } = useDailyQuota();
  const { t, language } = useLanguage();
  const [isAdmin, setIsAdmin] = useState(false);
  const [mobileCreateMenuOpen, setMobileCreateMenuOpen] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [workInProgress, setWorkInProgress] = useState({
    studio: false,
    restoration: false,
    trends: false
  });

  // Swipe gesture detection
  const minSwipeDistance = 50;

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;
    
    // Right swipe opens menu, left swipe closes it
    if (isRightSwipe && !mobileMenuOpen) {
      setMobileMenuOpen(true);
    } else if (isLeftSwipe && mobileMenuOpen) {
      setMobileMenuOpen(false);
    }
  };

  const megaMenuContent = {
    studio: {
      title: t('features.title', 'Create with AI'),
      description: t('features.description', 'Intelligent AI-powered photo editing tools'),
      icon: Wand2,
      color: "feature-enhance",
      features: [
        { icon: Copy, name: t('features.remix_style', 'Style Remix'), desc: t('features.remix_style_desc', 'Apply unique artistic styles'), link: '/studio?tab=remix', color: 'feature-remix' },
        { icon: Wand2, name: t('features.restore_photo', 'Photo Restoration'), desc: t('features.restore_photo_desc', 'Restore and colorize old photos'), link: '/studio?tab=restoration', color: 'feature-restoration' },
        { icon: TrendingUp, name: t('features.explore_trends', 'Explore Trends'), desc: t('features.explore_trends_desc', 'Discover and apply trending styles'), link: '/trends', color: 'feature-explore' },
        { icon: ImageIcon, name: t('features.id_photo', 'ID Photos'), desc: t('features.id_photo_desc', 'Create professional ID photos'), link: '/studio?tab=id-photo', color: 'feature-id-photo' }
      ]
    }
  };

  useEffect(() => {
    // Check for work in progress on mount and update periodically
    const checkWorkInProgress = () => {
      const hasStudioWork = !!(sessionStorage.getItem('studio_selected') || 
                               sessionStorage.getItem('studio_processed'));
      const hasRestorationWork = !!(sessionStorage.getItem('restoration_original') || 
                                    sessionStorage.getItem('restoration_restored'));
      const hasTrendsWork = !!sessionStorage.getItem('trends_uploaded');

      setWorkInProgress({
        studio: hasStudioWork,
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
    <header 
      className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="relative w-10 h-10">
              <img 
                src="/pegasus-logo.jpg" 
                alt="Pegasus AI" 
                className="w-full h-full object-contain transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:drop-shadow-[0_0_8px_hsl(var(--primary)/0.5)]"
              />
              <div className="absolute inset-0 bg-primary/5 blur-lg rounded-full group-hover:bg-primary/20 group-hover:blur-xl transition-all duration-300" />
            </div>
            <span className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent group-hover:scale-105 transition-transform duration-300">
              Pegasus AI
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {/* Create with AI - Using NavigationMenu for better UX */}
            <NavigationMenu>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuTrigger className="px-3 py-2 text-sm font-medium bg-transparent hover:bg-muted/50 data-[state=open]:bg-muted/50">
                    <Wand2 className="w-4 h-4 mr-2" />
                    {t('nav.create_with_ai', 'Create with AI')}
                    {workInProgress.studio && (
                      <span className="absolute top-1 right-1 w-2 h-2 bg-[hsl(var(--feature-enhance))] rounded-full animate-pulse" />
                    )}
                  </NavigationMenuTrigger>
                  <NavigationMenuContent className="w-[480px] p-0">
                    <Card className="p-6 shadow-2xl border-2 border-[hsl(var(--feature-enhance))]/20 bg-background">
                      <div className="flex gap-4 mb-4">
                        <div className="p-3 rounded-xl bg-[hsl(var(--feature-enhance))]/10">
                          <Wand2 className="w-8 h-8 text-[hsl(var(--feature-enhance))]" />
                        </div>
                        <div>
                          <h3 className="font-bold text-lg mb-1">{megaMenuContent.studio.title}</h3>
                          <p className="text-sm text-muted-foreground">{megaMenuContent.studio.description}</p>
                        </div>
                      </div>
                      <div className="grid gap-3">
                        {megaMenuContent.studio.features.map((feature, idx) => {
                          const colorVar = `hsl(var(--${feature.color}))`;
                          return (
                            <NavigationMenuLink key={idx} asChild>
                              <Link 
                                to={feature.link}
                                className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-all cursor-pointer group border border-transparent hover:shadow-md hover:border-[color:var(--feature-color)]"
                                style={{
                                  '--feature-color': colorVar,
                                } as React.CSSProperties}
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
                            </NavigationMenuLink>
                          );
                        })}
                      </div>
                    </Card>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>

            {/* Other menu items */}
            <Link to="/history" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
              <History className="w-4 h-4" />
              {t('nav.history', 'History')}
            </Link>
            {user && (
              <>
                <Link to="/credits-dashboard" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
                  <Coins className="w-4 h-4" />
                  {t('nav.credits', 'Credits')}
                </Link>
                <Link to="/referral" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50">
                  <Users className="w-4 h-4" />
                  {t('nav.referral', 'Referral')}
                </Link>
              </>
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
              <>
                <NotificationBell />
                <CreditsDropdown />
              </>
            )}
            <LanguageSelector />
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 transition-all hover:scale-105">
                    {user.user_metadata?.avatar_url ? (
                      <img
                        src={user.user_metadata.avatar_url}
                        alt="Avatar"
                        className="w-6 h-6 rounded-full transition-transform group-hover:scale-110"
                      />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                    <span className="max-w-[100px] truncate">
                      {user.user_metadata?.full_name || user.email}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 animate-in slide-in-from-top-2 duration-200">
                  <DropdownMenuItem asChild className="cursor-pointer transition-colors">
                    <Link to="/my-styles" className="flex items-center">
                      <Palette className="w-4 h-4 mr-2" />
                      Phong cách của tôi
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer transition-colors">
                    <Link to="/transaction-history" className="flex items-center">
                      <Receipt className="w-4 h-4 mr-2" />
                      Lịch sử giao dịch
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer transition-colors">
                    <Link to="/referral" className="flex items-center">
                      <Users className="w-4 h-4 mr-2" />
                      {t('menu.refer_friends', 'Refer Friends')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer transition-colors">
                    <Link to="/profile" className="flex items-center">
                      <User className="w-4 h-4 mr-2" />
                      {t('menu.profile_settings', 'Profile Settings')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut} className="cursor-pointer text-destructive transition-colors hover:bg-destructive/10">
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
          <div 
            className="md:hidden py-4 border-t border-border animate-in slide-in-from-top-4 duration-300 relative"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            {/* Enhanced swipe indicator with animation */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 px-2 py-3 bg-gradient-to-r from-primary/20 to-transparent rounded-r-xl backdrop-blur-sm">
              <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-[pulse_1.5s_ease-in-out_infinite]" />
                <div className="w-3 h-0.5 bg-primary/40 rounded-full animate-[pulse_1.5s_ease-in-out_infinite_200ms]" />
              </div>
              <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-primary/70 animate-[pulse_1.5s_ease-in-out_infinite_400ms]" />
                <div className="w-2 h-0.5 bg-primary/30 rounded-full animate-[pulse_1.5s_ease-in-out_infinite_600ms]" />
              </div>
              <div className="flex items-center gap-1">
                <div className="w-1.5 h-1.5 rounded-full bg-primary/50 animate-[pulse_1.5s_ease-in-out_infinite_800ms]" />
                <div className="w-1.5 h-0.5 bg-primary/20 rounded-full animate-[pulse_1.5s_ease-in-out_infinite_1000ms]" />
              </div>
            </div>
            <nav className="flex flex-col gap-2">
              {/* Mobile Mega Menu for Create with AI */}
              <Collapsible open={mobileCreateMenuOpen} onOpenChange={setMobileCreateMenuOpen}>
                <CollapsibleTrigger className="w-full text-sm font-medium text-foreground hover:text-[hsl(var(--feature-enhance))] transition-all flex items-center justify-between gap-2 p-3 rounded-md hover:bg-muted/50 relative group">
                  <div className="flex items-center gap-2">
                    <Wand2 className="w-4 h-4" />
                    {t('nav.create_with_ai', 'Create with AI')}
                    {(workInProgress.studio || workInProgress.restoration || workInProgress.trends) && (
                      <span className="w-2 h-2 bg-[hsl(var(--feature-enhance))] rounded-full animate-pulse" />
                    )}
                  </div>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${mobileCreateMenuOpen ? 'rotate-180' : ''}`} />
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-1 pt-2 animate-in slide-in-from-top-2 duration-200">
                  {megaMenuContent.studio.features.map((feature, idx) => {
                    const colorVar = `hsl(var(--${feature.color}))`;
                    return (
                      <Link 
                        key={idx} 
                        to={feature.link}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setMobileCreateMenuOpen(false);
                        }}
                        className="flex items-center gap-3 p-3 ml-4 rounded-lg hover:bg-muted/50 transition-all border border-transparent hover:shadow-md"
                        style={{
                          '--feature-color': colorVar,
                        } as React.CSSProperties}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = colorVar;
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
                            className="w-4 h-4" 
                            style={{ color: colorVar }}
                          />
                        </div>
                        <p className="font-medium text-sm">{feature.name}</p>
                      </Link>
                    );
                  })}
                </CollapsibleContent>
              </Collapsible>

              <Link 
                to="/history" 
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 rounded-md hover:bg-muted/50 hover:scale-[1.02]"
              >
                <History className="w-4 h-4" />
                {t('nav.history', 'History')}
              </Link>
              {user && (
                <>
                  <Link 
                    to="/credits-dashboard" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 rounded-md hover:bg-muted/50 hover:scale-[1.02]"
                  >
                    <Coins className="w-4 h-4" />
                    {t('nav.credits', 'Credits')}
                  </Link>
                  <Link 
                    to="/referral" 
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 rounded-md hover:bg-muted/50 hover:scale-[1.02]"
                  >
                    <Users className="w-4 h-4" />
                    {t('nav.referral', 'Referral')}
                  </Link>
                </>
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
