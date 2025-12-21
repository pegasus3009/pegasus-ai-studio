import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles, Menu, User, LogOut, Coins, Zap, Users, Shield, Wand2, History, Image as ImageIcon, Receipt, TrendingUp, Palette, Type, FileText, Copy, Crop, Upload, Heart, BookOpen, MapPin, Trophy } from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useDailyQuota } from "@/hooks/useDailyQuota";
import { useLanguage } from "@/contexts/LanguageContext";
import { Badge } from "@/components/ui/badge";
import { LanguageSelector } from "@/components/LanguageSelector";
import { CreditsDropdown } from "@/components/CreditsDropdown";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { NotificationBell } from "@/components/NotificationBell";
import { useNavigationSettings } from "@/hooks/useNavigationSettings";
import * as LucideIcons from "lucide-react";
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
  const { usage, remaining, dailyLimit, extraQuota, loading: quotaLoading } = useDailyQuota();
  const { t, language } = useLanguage();
  const [isAdmin, setIsAdmin] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const { settings: navSettings, loading: navLoading } = useNavigationSettings();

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
          <Link to="/" className="flex items-center gap-2 group" data-tour="logo">
            <div className="relative w-10 h-10">
              <img 
                src="/pegasus-logo.jpg" 
                alt="Pegasus AI" 
                width="40"
                height="40"
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="w-full h-full object-contain transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:drop-shadow-[0_0_8px_hsl(var(--primary)/0.5)]"
              />
              <div className="absolute inset-0 bg-primary/5 blur-lg rounded-full group-hover:bg-primary/20 group-hover:blur-xl transition-all duration-300" />
            </div>
            <span className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent group-hover:scale-105 transition-transform duration-300">
              Pegasus AI
            </span>
          </Link>

          {/* Desktop Navigation - fixed height to prevent CLS */}
          <nav className="hidden md:flex items-center gap-1 h-9">
            {/* AI Features Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2" data-tour="studio">
                  <Sparkles className="w-4 h-4" />
                  {t('nav.create_with_ai', 'Sáng tạo với AI')}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56 bg-background/95 backdrop-blur-lg border-border z-50">
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio" className="flex items-center">
                    <Wand2 className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12" />
                    {t('nav.remix_image', 'AI Studio')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=restoration" className="flex items-center">
                    <History className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12" />
                    {t('nav.restoration', 'Phục hồi ảnh')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=id-photo" className="flex items-center">
                    <ImageIcon className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-6deg]" />
                    {t('nav.id_photo', 'Tạo ảnh thẻ')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=generate" className="flex items-center">
                    <Type className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('home.features.text_to_image.title', language === 'vi' ? 'Tạo ảnh với Prompt' : 'Text to Image')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=prompt-enhancer" className="flex items-center">
                    <Sparkles className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12" />
                    {t('nav.prompt_enhancer', 'Nâng cấp Prompt')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=face-enhance" className="flex items-center">
                    <Sparkles className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.face_enhance', 'Nâng cấp mặt AI')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=bg-removal" className="flex items-center">
                    <ImageIcon className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.bg_removal', 'Xóa & Thay nền')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=smart-crop" className="flex items-center">
                    <Crop className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.smart_crop', 'Smart Crop')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=variations" className="flex items-center">
                    <Copy className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.variations', 'Tạo biến thể')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=style-mixer" className="flex items-center">
                    <Palette className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.style_mixer', 'Trộn Style')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=image-to-prompt" className="flex items-center">
                    <FileText className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.image_to_prompt', 'Ảnh→Prompt')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=batch" className="flex items-center">
                    <Upload className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.batch_processing', 'Xử lý hàng loạt')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=couple-photo" className="flex items-center">
                    <Heart className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.couple_photo', 'Ảnh Đôi')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=manga-comic" className="flex items-center">
                    <BookOpen className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('home.features.manga.title', language === 'vi' ? 'Tạo Comic' : 'Comic Creator')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/studio?tab=fun-map" className="flex items-center">
                    <MapPin className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110" />
                    {t('nav.fun_map', language === 'vi' ? 'Tạo Bản đồ thú vị' : 'Fun Map Creator')}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="cursor-pointer transition-colors group">
                  <Link to="/trends" className="flex items-center" data-tour="trends">
                    <TrendingUp className="w-4 h-4 mr-2 transition-transform duration-300 group-hover:scale-110 group-hover:translate-y-[-2px]" />
                    {t('nav.trends', 'Xu hướng hot')}
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Other menu items */}
            {!navLoading && navSettings
              .filter(nav => !['studio', 'trends', 'restoration'].includes(nav.menu_key))
              .map((navItem) => {
                const IconComponent = (LucideIcons as any)[navItem.icon] || Wand2;
                const label = language === 'vi' ? navItem.label_vi : navItem.label_en;
                
                return (
                  <Link 
                    key={navItem.menu_key}
                    to={navItem.route} 
                    className="px-3 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors flex items-center gap-2 rounded-md hover:bg-muted/50"
                  >
                    <IconComponent className="w-4 h-4" />
                    {label}
                  </Link>
                );
              })
            }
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
                <div data-tour="credits">
                  <CreditsDropdown />
                </div>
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
                    <Link to="/achievements" className="flex items-center">
                      <Trophy className="w-4 h-4 mr-2" />
                      {language === 'vi' ? 'Thành tựu' : 'Achievements'}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer transition-colors">
                    <Link to="/my-styles" className="flex items-center">
                      <Palette className="w-4 h-4 mr-2" />
                      {t('menu.my_styles', 'Phong cách của tôi')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer transition-colors">
                    <Link to="/transaction-history" className="flex items-center">
                      <Receipt className="w-4 h-4 mr-2" />
                      {t('menu.transaction_history', 'Lịch sử giao dịch')}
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
            className="md:hidden py-4 border-t border-border animate-in slide-in-from-top-4 duration-300 relative max-h-[calc(100vh-4rem)] overflow-y-auto"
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
            <nav className="flex flex-col gap-2 pb-20">
              {/* AI Features Submenu */}
              <div className="border-b border-border pb-2 mb-2">
                <div className="text-xs font-semibold text-muted-foreground px-3 py-2 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  {t('nav.create_with_ai', 'Sáng tạo với AI')}
                </div>
                <Link 
                  to="/studio" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Wand2 className="w-4 h-4 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12" />
                  {t('nav.remix_image', 'AI Studio')}
                </Link>
                <Link 
                  to="/studio?tab=restoration" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <History className="w-4 h-4 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12" />
                  {t('nav.restoration', 'Phục hồi ảnh')}
                </Link>
                <Link 
                  to="/studio?tab=id-photo" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <ImageIcon className="w-4 h-4 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-6deg]" />
                  {t('nav.id_photo', 'Tạo ảnh thẻ')}
                </Link>
                <Link 
                  to="/studio?tab=generate" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Type className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('home.features.text_to_image.title', language === 'vi' ? 'Tạo ảnh với Prompt' : 'Text to Image')}
                </Link>
                <Link 
                  to="/studio?tab=prompt-enhancer" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Sparkles className="w-4 h-4 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12" />
                  {t('nav.prompt_enhancer', 'Nâng cấp Prompt')}
                </Link>
                <Link 
                  to="/studio?tab=face-enhance" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Sparkles className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('nav.face_enhance', 'Nâng cấp mặt AI')}
                </Link>
                <Link 
                  to="/studio?tab=bg-removal" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <ImageIcon className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('nav.bg_removal', 'Xóa & Thay nền')}
                </Link>
                <Link 
                  to="/studio?tab=smart-crop" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Crop className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('nav.smart_crop', 'Smart Crop')}
                </Link>
                <Link 
                  to="/studio?tab=variations" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Copy className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('nav.variations', 'Tạo biến thể')}
                </Link>
                <Link 
                  to="/studio?tab=style-mixer" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Palette className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('nav.style_mixer', 'Trộn Style')}
                </Link>
                <Link 
                  to="/studio?tab=image-to-prompt" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <FileText className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('nav.image_to_prompt', 'Ảnh→Prompt')}
                </Link>
                <Link 
                  to="/studio?tab=batch" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Upload className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('nav.batch_processing', 'Xử lý hàng loạt')}
                </Link>
                <Link 
                  to="/studio?tab=couple-photo" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <Heart className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('nav.couple_photo', 'Ảnh Đôi')}
                </Link>
                <Link 
                  to="/studio?tab=manga-comic" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <BookOpen className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
                  {t('home.features.manga.title', language === 'vi' ? 'Tạo Comic' : 'Comic Creator')}
                </Link>
                <Link 
                  to="/trends" 
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 pl-6 rounded-md hover:bg-muted/50 group"
                >
                  <TrendingUp className="w-4 h-4 transition-transform duration-300 group-hover:scale-110 group-hover:translate-y-[-2px]" />
                  {t('nav.trends', 'Xu hướng hot')}
                </Link>
              </div>

              <Link
                to="/history" 
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 rounded-md hover:bg-muted/50 hover:scale-[1.02]"
              >
                <History className="w-4 h-4" />
                {t('nav.history', 'History')}
              </Link>
              {!navLoading && navSettings
                .filter(nav => !['studio', 'trends', 'restoration', 'history'].includes(nav.menu_key))
                .map((navItem) => {
                  const IconComponent = (LucideIcons as any)[navItem.icon] || Wand2;
                  const label = language === 'vi' ? navItem.label_vi : navItem.label_en;
                  
                  return (
                    <Link 
                      key={navItem.menu_key}
                      to={navItem.route}
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-sm font-medium text-foreground hover:text-primary transition-all flex items-center gap-2 p-3 rounded-md hover:bg-muted/50 hover:scale-[1.02]"
                    >
                      <IconComponent className="w-4 h-4" />
                      {label}
                    </Link>
                  );
                })
              }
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
