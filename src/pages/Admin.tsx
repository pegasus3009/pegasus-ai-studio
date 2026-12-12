import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, DollarSign, Key, BarChart, Globe, TrendingUp, Users, Gift, LayoutDashboard, Shield } from "lucide-react";
import { formatMoney, sumByCurrency } from "@/lib/money";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";

interface SystemSettings {
  platform_name: string;
  support_email: string;
  api_providers: {
    lovable: { enabled: boolean };
    openai: { enabled: boolean; key: string };
    stable_diffusion: { enabled: boolean; key: string };
  };
  ads_config: {
    adsense: { enabled: boolean; client_id: string };
    admob: { enabled: boolean; app_id: string };
  };
}

interface Stats {
  totalUsers: number;
  imagesProcessed: number;
  activeSubscriptions: number;
  revenue: { currency: string; total: number; count: number }[];
}

export default function Admin() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SystemSettings>({
    platform_name: "Pegasus AI",
    support_email: "support@pegasus-ai.com",
    api_providers: {
      lovable: { enabled: true },
      openai: { enabled: false, key: "" },
      stable_diffusion: { enabled: false, key: "" }
    },
    ads_config: {
      adsense: { enabled: false, client_id: "" },
      admob: { enabled: false, app_id: "" }
    }
  });
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    imagesProcessed: 0,
    activeSubscriptions: 0,
    revenue: []
  });

  useEffect(() => {
    if (!adminLoading && isAdmin && user) {
      Promise.all([fetchSettings(), fetchStats()]).then(() => {
        setLoading(false);
      });
    }
  }, [isAdmin, adminLoading, user]);

  const fetchSettings = async () => {
    const { data } = await supabase
      .from("system_settings")
      .select("*");

    if (data) {
      const settingsMap: any = {};
      data.forEach(setting => {
        const value = setting.setting_value as any;
        if (setting.setting_key === "platform_name") {
          settingsMap.platform_name = value.value;
        } else if (setting.setting_key === "support_email") {
          settingsMap.support_email = value.value;
        } else if (setting.setting_key === "api_providers") {
          settingsMap.api_providers = value;
        } else if (setting.setting_key === "ads_config") {
          settingsMap.ads_config = value;
        }
      });
      setSettings(prev => ({ ...prev, ...settingsMap }));
    }
  };

  const fetchStats = async () => {
    const [usersRes, imagesRes, revenueRes] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("processed_images").select("id", { count: "exact", head: true }),
      supabase.from("payment_transactions").select("amount, currency").eq("status", "completed")
    ]);

    const revenue = sumByCurrency(revenueRes.data ?? []);

    setStats({
      totalUsers: usersRes.count || 0,
      imagesProcessed: imagesRes.count || 0,
      activeSubscriptions: 0, // No longer tracking subscriptions
      revenue
    });
  };

  const updateSetting = async (key: string, value: any) => {
    const { error } = await supabase
      .from("system_settings")
      .update({ setting_value: value, updated_by: user!.id })
      .eq("setting_key", key);

    if (error) {
      toast.error(t('admin.save_error', 'Unable to update settings'));
    } else {
      toast.success(t('admin.save_success', 'Settings saved'));
      fetchSettings();
    }
  };

  const handleSaveGeneral = async () => {
    await Promise.all([
      updateSetting("platform_name", { value: settings.platform_name }),
      updateSetting("support_email", { value: settings.support_email })
    ]);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl">
            <p className="text-center text-muted-foreground">{t('admin.loading', 'Loading...')}</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-7xl">
          <div className="mb-8 animate-slide-up">
            <h1 className="text-4xl font-bold mb-2">Admin Panel</h1>
            <p className="text-muted-foreground">{t('admin.manage_system', 'Manage Pegasus AI system configuration')}</p>
          </div>

          {/* Quick Actions */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4 mb-6">
            <Link to="/admin/dashboard">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <LayoutDashboard className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">{t('admin.dashboard', 'Dashboard')}</h3>
                <p className="text-sm text-muted-foreground">{t('admin.overview', 'Overview')}</p>
              </Card>
            </Link>

            <Link to="/admin/users">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Shield className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">{t('admin.users', 'Users')}</h3>
                <p className="text-sm text-muted-foreground">{t('admin.manage_users', 'Manage users')}</p>
              </Card>
            </Link>
            
            <Link to="/admin/payments">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <DollarSign className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">{t('admin.payments', 'Payments')}</h3>
                <p className="text-sm text-muted-foreground">{t('admin.manage_transactions', 'Manage transactions')}</p>
              </Card>
            </Link>

            <Link to="/admin/credits">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Users className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">{t('admin.credits', 'Credits')}</h3>
                <p className="text-sm text-muted-foreground">{t('admin.manage_credits', 'Manage credits')}</p>
              </Card>
            </Link>

            <Link to="/admin/credit-codes">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Gift className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">{t('admin.credit_codes', 'Credit Codes')}</h3>
                <p className="text-sm text-muted-foreground">{t('admin.create_credit_codes', 'Create credit codes')}</p>
              </Card>
            </Link>

            <Link to="/admin/trends">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <TrendingUp className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Trends</h3>
                <p className="text-sm text-muted-foreground">{t('admin.manage_styles', 'Manage AI styles')}</p>
              </Card>
            </Link>

            <Link to="/admin/translations">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Globe className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">{t('admin.language', 'Language')}</h3>
                <p className="text-sm text-muted-foreground">{t('admin.manage_translations', 'Manage translations')}</p>
              </Card>
            </Link>

            <Link to="/admin/domain">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Globe className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Custom Domain</h3>
                <p className="text-sm text-muted-foreground">{t('admin.configure_domain', 'Configure domain')}</p>
              </Card>
            </Link>
          </div>

          <Tabs defaultValue="settings" className="space-y-6">
            <TabsList className="grid w-full max-w-2xl grid-cols-5">
              <TabsTrigger value="settings">
                <Settings className="w-4 h-4 mr-2" />
                {t('admin.settings', 'Settings')}
              </TabsTrigger>
              <TabsTrigger value="api">
                <Key className="w-4 h-4 mr-2" />
                API
              </TabsTrigger>
              <TabsTrigger value="ads">
                <DollarSign className="w-4 h-4 mr-2" />
                {t('admin.advertisements', 'Advertisements')}
              </TabsTrigger>
              <TabsTrigger value="stats">
                <BarChart className="w-4 h-4 mr-2" />
                {t('admin.statistics', 'Statistics')}
              </TabsTrigger>
              <TabsTrigger value="translations" asChild>
                <Link to="/admin/translations">
                  <Globe className="w-4 h-4 mr-2" />
                  {t('admin.language', 'Language')}
                </Link>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="settings" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">{t('admin.general_settings', 'General Settings')}</h2>
                <p className="text-muted-foreground mb-6">
                  {t('admin.platform_info', 'Configure basic platform information')}
                </p>
                
                <div className="space-y-6">
                  <div>
                    <Label htmlFor="platform_name">{t('admin.platform_name', 'Platform Name')}</Label>
                    <Input
                      id="platform_name"
                      value={settings.platform_name}
                      onChange={(e) => setSettings(prev => ({ ...prev, platform_name: e.target.value }))}
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label htmlFor="support_email">{t('admin.support_email', 'Support Email')}</Label>
                    <Input
                      id="support_email"
                      type="email"
                      value={settings.support_email}
                      onChange={(e) => setSettings(prev => ({ ...prev, support_email: e.target.value }))}
                      className="mt-2"
                    />
                  </div>

                  <Button onClick={handleSaveGeneral} className="bg-gradient-primary">
                    {t('admin.save_changes', 'Save Changes')}
                  </Button>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="api" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">{t('admin.api_config', 'API Configuration')}</h2>
                <p className="text-muted-foreground mb-6">
                  {t('admin.ai_api_services', 'Manage AI services and API endpoints')}
                </p>
                
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Lovable AI</h3>
                        <p className="text-sm text-muted-foreground">
                          {settings.api_providers.lovable.enabled ? t('admin.active', 'Active') : t('admin.inactive', 'Inactive')}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" disabled>{t('admin.default', 'Default')}</Button>
                    </div>
                  </div>

                  <div className="p-4 border border-border rounded-lg">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h3 className="font-medium">OpenAI</h3>
                          <p className="text-sm text-muted-foreground">
                            {settings.api_providers.openai.enabled ? t('admin.configured', 'Configured') : t('admin.not_configured', 'Not configured')}
                          </p>
                        </div>
                      </div>
                      <Input
                        placeholder="API Key"
                        type="password"
                        value={settings.api_providers.openai.key}
                        onChange={(e) => setSettings(prev => ({
                          ...prev,
                          api_providers: {
                            ...prev.api_providers,
                            openai: { ...prev.api_providers.openai, key: e.target.value, enabled: !!e.target.value }
                          }
                        }))}
                        className="mb-2"
                      />
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => updateSetting("api_providers", settings.api_providers)}
                      >
                        {t('admin.save', 'Save')}
                      </Button>
                    </div>
                  </div>

                  <div className="p-4 border border-border rounded-lg">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h3 className="font-medium">Stable Diffusion</h3>
                          <p className="text-sm text-muted-foreground">
                            {settings.api_providers.stable_diffusion.enabled ? t('admin.configured', 'Configured') : t('admin.not_configured', 'Not configured')}
                          </p>
                        </div>
                      </div>
                      <Input
                        placeholder="API Key"
                        type="password"
                        value={settings.api_providers.stable_diffusion.key}
                        onChange={(e) => setSettings(prev => ({
                          ...prev,
                          api_providers: {
                            ...prev.api_providers,
                            stable_diffusion: { ...prev.api_providers.stable_diffusion, key: e.target.value, enabled: !!e.target.value }
                          }
                        }))}
                        className="mb-2"
                      />
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => updateSetting("api_providers", settings.api_providers)}
                      >
                        {t('admin.save', 'Save')}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="ads" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">{t('admin.ad_settings', 'Advertisement Settings')}</h2>
                <p className="text-muted-foreground mb-6">
                  {t('admin.ad_network_config', 'Configure ad networks and monetization options')}
                </p>
                
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg">
                    <h3 className="font-medium mb-2">Google AdSense</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Trạng thái: {settings.ads_config.adsense.enabled ? "Đã cấu hình" : "Chưa cấu hình"}
                    </p>
                    <Input
                      placeholder="Client ID"
                      value={settings.ads_config.adsense.client_id}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        ads_config: {
                          ...prev.ads_config,
                          adsense: { client_id: e.target.value, enabled: !!e.target.value }
                        }
                      }))}
                      className="mb-2"
                    />
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => updateSetting("ads_config", settings.ads_config)}
                    >
                      Lưu
                    </Button>
                  </div>

                  <div className="p-4 border border-border rounded-lg">
                    <h3 className="font-medium mb-2">AdMob (Mobile)</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Trạng thái: {settings.ads_config.admob.enabled ? "Đã cấu hình" : "Chưa cấu hình"}
                    </p>
                    <Input
                      placeholder="App ID"
                      value={settings.ads_config.admob.app_id}
                      onChange={(e) => setSettings(prev => ({
                        ...prev,
                        ads_config: {
                          ...prev.ads_config,
                          admob: { app_id: e.target.value, enabled: !!e.target.value }
                        }
                      }))}
                      className="mb-2"
                    />
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => updateSetting("ads_config", settings.ads_config)}
                    >
                      Lưu
                    </Button>
                  </div>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="stats" className="animate-fade-in">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">{t('admin.total_users', 'Total Users')}</p>
                  <p className="text-3xl font-bold">{stats.totalUsers}</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">{t('admin.images_processed', 'Images Processed')}</p>
                  <p className="text-3xl font-bold">{stats.imagesProcessed}</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">{t('admin.active_subscriptions', 'Active Subscriptions')}</p>
                  <p className="text-3xl font-bold">{stats.activeSubscriptions}</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">Doanh thu / Revenue</p>
                  {stats.revenue.length === 0 && <p className="text-3xl font-bold">—</p>}
                  {stats.revenue.map((r) => (
                    <p key={r.currency} className="text-2xl font-bold">{formatMoney(r.total, r.currency)}</p>
                  ))}
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
