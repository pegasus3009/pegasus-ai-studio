import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Globe, Save, Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function AdminDomain() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [customDomain, setCustomDomain] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    checkAdminAndFetch();
  }, [user, navigate]);

  const checkAdminAndFetch = async () => {
    if (!user) return;

    try {
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .single();

      if (roleData?.role !== "admin") {
        navigate("/");
        toast.error("Bạn không có quyền truy cập trang này");
        return;
      }

      await fetchCustomDomain();
    } catch (error) {
      console.error("Error checking admin:", error);
      navigate("/");
    }
  };

  const fetchCustomDomain = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", "custom_domain")
        .single();

      if (error) throw error;

      const setting = data?.setting_value as { domain: string; enabled: boolean };
      setCustomDomain(setting?.domain || "");
      setEnabled(setting?.enabled || false);
    } catch (error) {
      console.error("Error fetching custom domain:", error);
      toast.error("Không thể tải cấu hình domain");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("system_settings")
        .update({
          setting_value: {
            domain: customDomain,
            enabled: enabled,
          },
          updated_by: user?.id,
        })
        .eq("setting_key", "custom_domain");

      if (error) throw error;

      toast.success("Đã lưu cấu hình custom domain!");
    } catch (error) {
      console.error("Error saving custom domain:", error);
      toast.error("Không thể lưu cấu hình");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-8">
          <div className="text-center">Đang tải...</div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
            <Globe className="h-10 w-10 text-primary" />
            Cấu hình Custom Domain
          </h1>
          <p className="text-muted-foreground">
            Thiết lập domain riêng cho referral links
          </p>
        </div>

        <Card className="p-6 mb-6">
          <Alert className="mb-6">
            <Info className="h-4 w-4" />
            <AlertDescription>
              Khi bật custom domain, tất cả referral links sẽ sử dụng domain này thay vì domain mặc định.
              Hãy đảm bảo domain của bạn đã được cấu hình chính xác và đang hoạt động.
            </AlertDescription>
          </Alert>

          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <Label htmlFor="enable-domain" className="text-base font-semibold">
                  Bật Custom Domain
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Sử dụng domain riêng cho referral links
                </p>
              </div>
              <Switch
                id="enable-domain"
                checked={enabled}
                onCheckedChange={setEnabled}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="custom-domain">
                Custom Domain <span className="text-muted-foreground">(không bắt buộc https://)</span>
              </Label>
              <Input
                id="custom-domain"
                type="text"
                placeholder="domain.com hoặc https://domain.com"
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                disabled={!enabled}
                className="font-mono"
              />
              <p className="text-sm text-muted-foreground">
                Ví dụ: mydomain.com, www.mydomain.com, hoặc https://mydomain.com
              </p>
            </div>

            {customDomain && enabled && (
              <div className="p-4 bg-muted rounded-lg">
                <h3 className="font-semibold mb-2">Preview Referral Link:</h3>
                <p className="font-mono text-sm text-primary break-all">
                  {customDomain.startsWith("http") ? customDomain : `https://${customDomain}`}/auth?ref=EXAMPLE_CODE
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => navigate("/admin")}
              >
                Hủy
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving || (enabled && !customDomain)}
              >
                <Save className="mr-2 h-4 w-4" />
                {saving ? "Đang lưu..." : "Lưu cấu hình"}
              </Button>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-xl font-bold mb-4">Hướng dẫn cấu hình DNS</h2>
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="font-semibold mb-2">1. Trỏ domain về server:</h3>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-2">
                <li>Đăng nhập vào trang quản lý DNS của domain registrar</li>
                <li>Tạo A record trỏ về IP của server</li>
                <li>Hoặc tạo CNAME record trỏ về domain hiện tại</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-2">2. Đợi DNS lan truyền:</h3>
              <p className="text-muted-foreground ml-2">
                Thường mất từ 5-30 phút, có thể lên đến 48 giờ
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-2">3. Bật Custom Domain:</h3>
              <p className="text-muted-foreground ml-2">
                Sau khi DNS đã hoạt động, bật switch và nhập domain vào form trên
              </p>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
