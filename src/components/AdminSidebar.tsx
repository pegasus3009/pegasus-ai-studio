import { useLocation } from "react-router-dom";
import { NavLink } from "@/components/NavLink";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  LayoutDashboard,
  Users,
  DollarSign,
  Gift,
  CreditCard,
  TrendingUp,
  Globe,
  Settings,
  Shield,
  QrCode,
  FileCheck,
  Wallet,
  Sparkles,
  Images,
  TestTube2,
  Navigation,
  AlertTriangle,
  ToggleLeft,
  Tags,
  Bell,
  Activity,
  Trophy,
  Search,
  Megaphone
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

export function AdminSidebar() {
  const { state } = useSidebar();
  const { t } = useLanguage();
  const location = useLocation();
  const collapsed = state === "collapsed";

  const menuItems = [
    { titleKey: "admin.dashboard", url: "/admin/dashboard", icon: LayoutDashboard },
    { titleKey: "admin.users", url: "/admin/users", icon: Users },
    { titleKey: "admin.payments", url: "/admin/payments", icon: DollarSign },
    { titleKey: "admin.payment_methods", url: "/admin/payment-methods", icon: ToggleLeft },
    { titleKey: "admin.payment_config", url: "/admin/payment-config", icon: QrCode },
    { titleKey: "admin.vnpay_config", url: "/admin/vnpay-config", icon: CreditCard },
    { titleKey: "admin.payos_config", url: "/admin/payos-config", icon: CreditCard },
    { titleKey: "admin.test_vnpay", url: "/admin/test-vnpay", icon: TestTube2 },
    { titleKey: "admin.vietqr_logs", url: "/admin/vietqr-logs", icon: FileCheck },
    { titleKey: "admin.nowpayments", url: "/admin/nowpayments", icon: Wallet },
    { titleKey: "admin.nowpayments_config", url: "/admin/nowpayments-config", icon: Settings },
    { titleKey: "admin.fraud_alerts", url: "/admin/fraud-alerts", icon: Shield },
    { titleKey: "admin.notifications", url: "/admin/notifications", icon: Bell },
    { titleKey: "admin.ai_usage", url: "/admin/ai-usage", icon: Activity },
    { titleKey: "admin.error_logs", url: "/admin/error-logs", icon: AlertTriangle },
    { titleKey: "admin.feature_activity", url: "/admin/feature-activity", icon: Activity },
    { titleKey: "admin.credits", url: "/admin/credits", icon: CreditCard },
    { titleKey: "admin.credit_audit", url: "/admin/credit-audit", icon: Search },
    { titleKey: "admin.credit_codes", url: "/admin/credit-codes", icon: Gift },
    { titleKey: "admin.revenue", url: "/admin/revenue", icon: TrendingUp },
    { titleKey: "admin.trends", url: "/admin/trends", icon: TrendingUp },
    { titleKey: "admin.creative_styles", url: "/admin/creative-styles", icon: Sparkles },
    { titleKey: "admin.style_analytics", url: "/admin/style-analytics", icon: TrendingUp },
    { titleKey: "admin.creative_library", url: "/admin/creative-library", icon: Sparkles },
    { titleKey: "admin.prompt_rewriter", url: "/admin/prompt-rewriter", icon: Sparkles },
    { titleKey: "admin.image_history", url: "/admin/image-history", icon: Images },
    { titleKey: "admin.gamification", url: "/admin/gamification", icon: Trophy },
    { titleKey: "admin.language", url: "/admin/translations", icon: Globe },
    { titleKey: "admin.translations_dashboard", url: "/admin/translations-dashboard", icon: Globe },
    { titleKey: "admin.tag_translations", url: "/admin/tag-translations", icon: Tags },
    { titleKey: "admin.navigation", url: "/admin/navigation-settings", icon: Navigation },
    { titleKey: "admin.banners", url: "/admin/banners", icon: LayoutDashboard },
    { titleKey: "admin.ads", url: "/admin/ads", icon: Megaphone },
    { titleKey: "admin.domain", url: "/admin/domain", icon: Globe },
    { titleKey: "admin.settings", url: "/admin", icon: Settings },
  ];

  return (
    <Sidebar
      className={collapsed ? "w-14" : "w-60"}
      collapsible="icon"
    >
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className={collapsed ? "text-xs" : ""}>
            {collapsed ? <Shield className="h-4 w-4" /> : t('nav.admin_panel', 'Admin Panel')}
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => {
                const isActive = location.pathname === item.url;
                
                return (
                  <SidebarMenuItem key={item.titleKey}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        className="hover:bg-accent/50 transition-colors"
                        activeClassName="bg-accent text-accent-foreground font-medium"
                      >
                        <item.icon className={collapsed ? "h-5 w-5" : "h-4 w-4 mr-2"} />
                        {!collapsed && <span>{t(item.titleKey, item.titleKey)}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
