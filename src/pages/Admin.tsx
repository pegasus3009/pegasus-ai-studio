import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, DollarSign, Key, BarChart, Globe, TrendingUp, Users, Gift, LayoutDashboard, Shield } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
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
  revenue: number;
}

export default function Admin() {
  const { user } = useAuth();
  const navigate = useNavigate();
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
    revenue: 0
  });

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    checkAdminAndFetch();
  }, [user, navigate]);

  const checkAdminAndFetch = async () => {
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user!.id)
      .eq("role", "admin")
      .single();

    if (!roleData) {
      toast.error("Bạn không có quyền truy cập trang này");
      navigate("/");
      return;
    }

    await Promise.all([fetchSettings(), fetchStats()]);
    setLoading(false);
  };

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
    const [usersRes, imagesRes, subsRes, revenueRes] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("processed_images").select("id", { count: "exact", head: true }),
      supabase.from("subscriptions").select("id", { count: "exact", head: true }).eq("status", "active").neq("plan", "free"),
      supabase.from("payment_transactions").select("amount").eq("status", "completed")
    ]);

    const revenue = revenueRes.data?.reduce((sum, t) => sum + Number(t.amount), 0) || 0;

    setStats({
      totalUsers: usersRes.count || 0,
      imagesProcessed: imagesRes.count || 0,
      activeSubscriptions: subsRes.count || 0,
      revenue
    });
  };

  const updateSetting = async (key: string, value: any) => {
    const { error } = await supabase
      .from("system_settings")
      .update({ setting_value: value, updated_by: user!.id })
      .eq("setting_key", key);

    if (error) {
      toast.error("Không thể cập nhật cài đặt");
    } else {
      toast.success("Đã lưu cài đặt");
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
            <p className="text-center text-muted-foreground">Đang tải...</p>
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
            <p className="text-muted-foreground">Quản lý cấu hình hệ thống Pegasus AI</p>
          </div>

          {/* Quick Actions */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4 mb-6">
            <Link to="/admin/dashboard">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <LayoutDashboard className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Dashboard</h3>
                <p className="text-sm text-muted-foreground">Thống kê tổng quan</p>
              </Card>
            </Link>

            <Link to="/admin/users">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Shield className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Users</h3>
                <p className="text-sm text-muted-foreground">Quản lý users</p>
              </Card>
            </Link>
            
            <Link to="/admin/payments">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <DollarSign className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Payments</h3>
                <p className="text-sm text-muted-foreground">Quản lý giao dịch</p>
              </Card>
            </Link>

            <Link to="/admin/credits">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Users className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Credits</h3>
                <p className="text-sm text-muted-foreground">Quản lý credit</p>
              </Card>
            </Link>

            <Link to="/admin/credit-codes">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Gift className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Mã Credit</h3>
                <p className="text-sm text-muted-foreground">Tạo mã credit</p>
              </Card>
            </Link>

            <Link to="/admin/trends">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <TrendingUp className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Trends</h3>
                <p className="text-sm text-muted-foreground">Quản lý phong cách AI</p>
              </Card>
            </Link>

            <Link to="/admin/translations">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Globe className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Ngôn ngữ</h3>
                <p className="text-sm text-muted-foreground">Quản lý bản dịch</p>
              </Card>
            </Link>

            <Link to="/admin/domain">
              <Card className="p-4 hover:bg-accent transition-colors cursor-pointer">
                <Globe className="h-5 w-5 mb-2 text-primary" />
                <h3 className="font-semibold">Custom Domain</h3>
                <p className="text-sm text-muted-foreground">Cấu hình domain</p>
              </Card>
            </Link>
          </div>

          <Tabs defaultValue="settings" className="space-y-6">
            <TabsList className="grid w-full max-w-2xl grid-cols-5">
              <TabsTrigger value="settings">
                <Settings className="w-4 h-4 mr-2" />
                Cài đặt
              </TabsTrigger>
              <TabsTrigger value="api">
                <Key className="w-4 h-4 mr-2" />
                API
              </TabsTrigger>
              <TabsTrigger value="ads">
                <DollarSign className="w-4 h-4 mr-2" />
                Quảng cáo
              </TabsTrigger>
              <TabsTrigger value="stats">
                <BarChart className="w-4 h-4 mr-2" />
                Thống kê
              </TabsTrigger>
              <TabsTrigger value="translations" asChild>
                <Link to="/admin/translations">
                  <Globe className="w-4 h-4 mr-2" />
                  Ngôn ngữ
                </Link>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="settings" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">Cài đặt chung</h2>
                <p className="text-muted-foreground mb-6">
                  Cấu hình thông tin cơ bản của nền tảng
                </p>
                
                <div className="space-y-6">
                  <div>
                    <Label htmlFor="platform_name">Tên nền tảng</Label>
                    <Input
                      id="platform_name"
                      value={settings.platform_name}
                      onChange={(e) => setSettings(prev => ({ ...prev, platform_name: e.target.value }))}
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <Label htmlFor="support_email">Email hỗ trợ</Label>
                    <Input
                      id="support_email"
                      type="email"
                      value={settings.support_email}
                      onChange={(e) => setSettings(prev => ({ ...prev, support_email: e.target.value }))}
                      className="mt-2"
                    />
                  </div>

                  <Button onClick={handleSaveGeneral} className="bg-gradient-primary">
                    Lưu thay đổi
                  </Button>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="api" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">Cấu hình API</h2>
                <p className="text-muted-foreground mb-6">
                  Quản lý các dịch vụ AI và API endpoint
                </p>
                
                <div className="space-y-4">
                  <div className="p-4 border border-border rounded-lg">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium">Lovable AI</h3>
                        <p className="text-sm text-muted-foreground">
                          {settings.api_providers.lovable.enabled ? "Đang hoạt động" : "Không hoạt động"}
                        </p>
                      </div>
                      <Button variant="outline" size="sm" disabled>Mặc định</Button>
                    </div>
                  </div>

                  <div className="p-4 border border-border rounded-lg">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h3 className="font-medium">OpenAI</h3>
                          <p className="text-sm text-muted-foreground">
                            {settings.api_providers.openai.enabled ? "Đã cấu hình" : "Chưa cấu hình"}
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
                        Lưu
                      </Button>
                    </div>
                  </div>

                  <div className="p-4 border border-border rounded-lg">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h3 className="font-medium">Stable Diffusion</h3>
                          <p className="text-sm text-muted-foreground">
                            {settings.api_providers.stable_diffusion.enabled ? "Đã cấu hình" : "Chưa cấu hình"}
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
                        Lưu
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="ads" className="animate-fade-in">
              <Card className="p-6">
                <h2 className="text-xl font-semibold mb-4">Cài đặt quảng cáo</h2>
                <p className="text-muted-foreground mb-6">
                  Cấu hình mạng quảng cáo và tùy chọn kiếm tiền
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
                  <p className="text-sm text-muted-foreground mb-2">Tổng số người dùng</p>
                  <p className="text-3xl font-bold">{stats.totalUsers}</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">Ảnh đã xử lý</p>
                  <p className="text-3xl font-bold">{stats.imagesProcessed}</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">Subscription đang hoạt động</p>
                  <p className="text-3xl font-bold">{stats.activeSubscriptions}</p>
                </Card>

                <Card className="p-6">
                  <p className="text-sm text-muted-foreground mb-2">Doanh thu</p>
                  <p className="text-3xl font-bold">${stats.revenue.toFixed(2)}</p>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
