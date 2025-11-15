import { useState, useEffect } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { toast } from "sonner";
import { Save, CreditCard, Eye, EyeOff } from "lucide-react";

interface VNPayConfig {
  tmn_code?: string;
  hash_secret?: string;
  encrypted_tmn_code?: string;
  encrypted_hash_secret?: string;
}

export default function AdminVNPayConfig() {
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [loading, setLoading] = useState(false);
  const [config, setConfig] = useState<VNPayConfig>({});
  const [showTmnCode, setShowTmnCode] = useState(false);
  const [showHashSecret, setShowHashSecret] = useState(false);

  useEffect(() => {
    if (!adminLoading && isAdmin) {
      fetchConfig();
    }
  }, [isAdmin, adminLoading]);

  const fetchConfig = async () => {
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", "vnpay_config")
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data?.setting_value) {
        const vnpayConfig = data.setting_value as VNPayConfig;
        
        // Decrypt if encrypted values exist
        if (vnpayConfig.encrypted_tmn_code && vnpayConfig.encrypted_hash_secret) {
          const { data: decryptedData, error: decryptError } = await supabase.functions.invoke(
            "decrypt-vnpay-credentials",
            {
              body: {
                encrypted_tmn_code: vnpayConfig.encrypted_tmn_code,
                encrypted_hash_secret: vnpayConfig.encrypted_hash_secret,
              },
            }
          );

          if (decryptError) {
            console.error("Decryption error:", decryptError);
            toast.error("Không thể giải mã thông tin");
            return;
          }

          setConfig({
            tmn_code: decryptedData.tmn_code,
            hash_secret: decryptedData.hash_secret,
            encrypted_tmn_code: vnpayConfig.encrypted_tmn_code,
            encrypted_hash_secret: vnpayConfig.encrypted_hash_secret,
          });
        }
      }
    } catch (error) {
      console.error("Error fetching config:", error);
      toast.error("Không thể tải cấu hình VNPay");
    }
  };

  const handleSave = async () => {
    if (!config.tmn_code || !config.hash_secret) {
      toast.error("Vui lòng nhập đầy đủ thông tin");
      return;
    }

    setLoading(true);
    try {
      // Encrypt credentials
      const { data: encryptedData, error: encryptError } = await supabase.functions.invoke(
        "encrypt-vnpay-credentials",
        {
          body: {
            tmnCode: config.tmn_code,
            hashSecret: config.hash_secret,
          },
        }
      );

      if (encryptError) {
        throw encryptError;
      }

      // Save to system_settings
      const { error: saveError } = await supabase
        .from("system_settings")
        .upsert({
          setting_key: "vnpay_config",
          setting_value: {
            encrypted_tmn_code: encryptedData.encrypted_tmn_code,
            encrypted_hash_secret: encryptedData.encrypted_hash_secret,
          },
        });

      if (saveError) throw saveError;

      toast.success("Đã lưu cấu hình VNPay");
      fetchConfig();
    } catch (error) {
      console.error("Error saving config:", error);
      toast.error("Có lỗi xảy ra khi lưu cấu hình");
    } finally {
      setLoading(false);
    }
  };

  if (adminLoading) {
    return null;
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Cấu hình VNPay</h1>
          <p className="text-muted-foreground mt-2">
            Quản lý thông tin API VNPay để chấp nhận thanh toán thẻ quốc tế
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Thông tin API VNPay
            </CardTitle>
            <CardDescription>
              Cấu hình TMN Code và Hash Secret từ VNPay Dashboard
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tmn_code">TMN Code</Label>
              <div className="relative">
                <Input
                  id="tmn_code"
                  type={showTmnCode ? "text" : "password"}
                  value={config.tmn_code || ""}
                  onChange={(e) => setConfig({ ...config, tmn_code: e.target.value })}
                  placeholder="Nhập VNPay TMN Code"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowTmnCode(!showTmnCode)}
                >
                  {showTmnCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="hash_secret">Hash Secret</Label>
              <div className="relative">
                <Input
                  id="hash_secret"
                  type={showHashSecret ? "text" : "password"}
                  value={config.hash_secret || ""}
                  onChange={(e) => setConfig({ ...config, hash_secret: e.target.value })}
                  placeholder="Nhập VNPay Hash Secret"
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowHashSecret(!showHashSecret)}
                >
                  {showHashSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="pt-4">
              <Button onClick={handleSave} disabled={loading}>
                <Save className="mr-2 h-4 w-4" />
                {loading ? "Đang lưu..." : "Lưu cấu hình"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-muted/50">
          <CardHeader>
            <CardTitle className="text-sm">Hướng dẫn</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>1. Đăng nhập vào VNPay Merchant Dashboard</p>
            <p>2. Vào mục Cấu hình {">"} Thông tin tích hợp</p>
            <p>3. Copy TMN Code và Hash Secret</p>
            <p>4. Paste vào form trên và lưu cấu hình</p>
            <p className="text-muted-foreground mt-4">
              * Thông tin được mã hóa và lưu trữ an toàn trong database
            </p>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
