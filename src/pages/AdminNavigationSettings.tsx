import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Save, Eye, EyeOff } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface NavigationSetting {
  id: string;
  menu_key: string;
  label_vi: string;
  label_en: string;
  icon: string;
  route: string;
  is_enabled: boolean;
  display_order: number;
  target_countries: string[] | null;
}

export default function AdminNavigationSettings() {
  const { language } = useLanguage();
  const [settings, setSettings] = useState<NavigationSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("navigation_settings")
        .select("*")
        .order("display_order");

      if (error) throw error;
      setSettings(data || []);
    } catch (error) {
      console.error("Error fetching navigation settings:", error);
      toast.error("Không thể tải cấu hình menu");
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (id: string, currentValue: boolean) => {
    setSettings(settings.map(s => 
      s.id === id ? { ...s, is_enabled: !currentValue } : s
    ));
  };

  const handleOrderChange = (id: string, newOrder: number) => {
    setSettings(settings.map(s => 
      s.id === id ? { ...s, display_order: newOrder } : s
    ));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates = settings.map(setting => ({
        id: setting.id,
        is_enabled: setting.is_enabled,
        display_order: setting.display_order
      }));

      for (const update of updates) {
        const { error } = await supabase
          .from("navigation_settings")
          .update({ 
            is_enabled: update.is_enabled,
            display_order: update.display_order 
          })
          .eq("id", update.id);

        if (error) throw error;
      }

      toast.success("Đã lưu cấu hình menu thành công!");
      fetchSettings();
    } catch (error) {
      console.error("Error saving navigation settings:", error);
      toast.error("Lỗi khi lưu cấu hình menu");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-96">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Quản Lý Menu Điều Hướng</h1>
          <p className="text-muted-foreground mt-2">
            Bật/tắt và sắp xếp thứ tự hiển thị các mục menu trên Header
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Cấu Hình Menu</CardTitle>
            <CardDescription>
              Chỉnh sửa hiển thị và thứ tự của các mục menu. Thay đổi sẽ áp dụng ngay lập tức cho tất cả người dùng.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {settings.map((setting) => (
              <div 
                key={setting.id} 
                className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-4 flex-1">
                  <div className="w-12">
                    <Label htmlFor={`order-${setting.id}`} className="text-xs text-muted-foreground">
                      Thứ tự
                    </Label>
                    <Input
                      id={`order-${setting.id}`}
                      type="number"
                      value={setting.display_order}
                      onChange={(e) => handleOrderChange(setting.id, parseInt(e.target.value) || 0)}
                      className="w-full h-8 text-center"
                      min="0"
                    />
                  </div>
                  
                  <div className="flex-1">
                    <div className="font-medium text-foreground">
                      {language === 'vi' ? setting.label_vi : setting.label_en}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {setting.route}
                      {setting.target_countries && setting.target_countries.length > 0 && (
                        <span className="ml-2 text-xs px-2 py-0.5 rounded bg-muted">
                          {setting.target_countries.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {setting.is_enabled ? (
                      <Eye className="h-4 w-4 text-green-500" />
                    ) : (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    )}
                    <Switch
                      checked={setting.is_enabled}
                      onCheckedChange={() => handleToggle(setting.id, setting.is_enabled)}
                    />
                    <span className="text-sm text-muted-foreground min-w-[80px]">
                      {setting.is_enabled ? "Hiển thị" : "Ẩn"}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            <div className="flex justify-end pt-4">
              <Button 
                onClick={handleSave} 
                disabled={saving}
                className="gap-2"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Lưu Thay Đổi
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
