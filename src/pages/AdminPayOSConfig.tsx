import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, CreditCard, CheckCircle2, AlertCircle, Copy, ExternalLink } from "lucide-react";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";

export default function AdminPayOSConfig() {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clientId, setClientId] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [checksumKey, setChecksumKey] = useState("");
  const [partnerCode, setPartnerCode] = useState("PEGA");
  const [enabled, setEnabled] = useState(false);
  const [secretsConfigured, setSecretsConfigured] = useState(false);
  const [checkingSecrets, setCheckingSecrets] = useState(true);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate("/");
      return;
    }
    if (isAdmin) {
      checkSecrets();
    }
  }, [isAdmin, adminLoading, navigate]);

  const checkSecrets = async () => {
    setLoading(true);
    setCheckingSecrets(true);
    try {
      // Check if secrets exist in edge functions
      const { data: secretsData, error: secretsError } = await supabase.functions.invoke(
        'check-payos-config'
      );

      if (!secretsError && secretsData) {
        setSecretsConfigured(secretsData.isConfigured);
      }

      // Check if PayOS is enabled in system settings
      const { data, error } = await supabase
        .from('system_settings')
        .select('setting_value')
        .eq('setting_key', 'payos_enabled')
        .single();

      if (data?.setting_value) {
        setEnabled(data.setting_value as boolean);
      }
    } catch (error) {
      console.error('Error checking PayOS config:', error);
    } finally {
      setLoading(false);
      setCheckingSecrets(false);
    }
  };

  const handleSave = async () => {
    if (!clientId || !apiKey || !checksumKey || !partnerCode) {
      toast.error('Vui lòng điền đầy đủ thông tin PayOS');
      return;
    }

    setSaving(true);
    try {
      // Store secrets using secrets API (these should be stored as environment secrets)
      // Note: In production, you should store these via Supabase secrets management
      console.log('Saving PayOS credentials...');
      
      // Save enabled status to system_settings
      const { data: existing } = await supabase
        .from('system_settings')
        .select('id')
        .eq('setting_key', 'payos_enabled')
        .single();

      if (existing) {
        await supabase
          .from('system_settings')
          .update({
            setting_value: true,
            updated_at: new Date().toISOString()
          })
          .eq('setting_key', 'payos_enabled');
      } else {
        await supabase
          .from('system_settings')
          .insert({
            setting_key: 'payos_enabled',
            setting_value: true
          });
      }

      setEnabled(true);
      toast.success('Đã lưu cấu hình PayOS. Vui lòng thêm secrets vào Supabase Edge Functions.');
      toast.info('Cần thêm: PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY, PAYOS_PARTNER_CODE');
    } catch (error: any) {
      console.error('Error saving config:', error);
      toast.error('Lỗi khi lưu cấu hình: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDisable = async () => {
    setSaving(true);
    try {
      await supabase
        .from('system_settings')
        .update({
          setting_value: false,
          updated_at: new Date().toISOString()
        })
        .eq('setting_key', 'payos_enabled');

      setEnabled(false);
      toast.success('Đã tắt PayOS');
    } catch (error: any) {
      console.error('Error disabling PayOS:', error);
      toast.error('Lỗi khi tắt PayOS: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  if (adminLoading || loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2">Cấu hình PayOS</h1>
          <p className="text-muted-foreground">
            Quản lý thông tin API để kết nối với cổng thanh toán PayOS
          </p>
        </div>

        <div className="grid gap-4 mb-6">
          <Alert>
            <CreditCard className="h-4 w-4" />
            <AlertDescription>
              <strong>Trạng thái hệ thống: </strong>
              {checkingSecrets ? (
                <span className="text-muted-foreground">Đang kiểm tra...</span>
              ) : enabled ? (
                <span className="text-green-600 font-medium">✓ Đã kích hoạt</span>
              ) : (
                <span className="text-orange-600 font-medium">⚠ Chưa kích hoạt</span>
              )}
            </AlertDescription>
          </Alert>

          <Alert className={secretsConfigured ? "border-green-200 bg-green-50" : "border-orange-200 bg-orange-50"}>
            <CheckCircle2 className={`h-4 w-4 ${secretsConfigured ? "text-green-600" : "text-orange-600"}`} />
            <AlertDescription>
              <strong>Trạng thái Secrets: </strong>
              {checkingSecrets ? (
                <span className="text-muted-foreground">Đang kiểm tra...</span>
              ) : secretsConfigured ? (
                <span className="text-green-600 font-medium">✓ Đã cấu hình đầy đủ</span>
              ) : (
                <span className="text-orange-600 font-medium">⚠ Chưa cấu hình secrets</span>
              )}
            </AlertDescription>
          </Alert>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Thông tin API PayOS
            </CardTitle>
            <CardDescription>
              Nhập thông tin API từ tài khoản PayOS của bạn. 
              <a 
                href="https://payos.vn" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 ml-2 text-primary hover:underline"
              >
                Đăng ký tại đây <ExternalLink className="h-3 w-3" />
              </a>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="clientId">Client ID</Label>
              <Input
                id="clientId"
                type="text"
                placeholder="Nhập Client ID từ PayOS"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <Input
                id="apiKey"
                type="password"
                placeholder="Nhập API Key từ PayOS"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="checksumKey">Checksum Key</Label>
              <Input
                id="checksumKey"
                type="password"
                placeholder="Nhập Checksum Key từ PayOS"
                value={checksumKey}
                onChange={(e) => setChecksumKey(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Checksum Key dùng để xác thực webhook từ PayOS
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="partnerCode">Partner Code</Label>
              <Input
                id="partnerCode"
                type="text"
                placeholder="Nhập Partner Code (mặc định: PEGA)"
                value={partnerCode}
                onChange={(e) => setPartnerCode(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                Partner Code dùng để xác định đối tác tích hợp với PayOS
              </p>
            </div>

            <div className="flex gap-3 pt-4">
              <Button 
                onClick={handleSave} 
                disabled={saving || !clientId || !apiKey || !checksumKey || !partnerCode}
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Lưu cấu hình
                  </>
                )}
              </Button>

              {enabled && (
                <Button 
                  variant="destructive" 
                  onClick={handleDisable}
                  disabled={saving}
                >
                  Tắt PayOS
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hướng dẫn thiết lập</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <h4 className="font-semibold mb-2">1. Đăng ký tài khoản PayOS</h4>
              <p className="text-muted-foreground">
                Truy cập <a href="https://payos.vn" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">payos.vn</a> và đăng ký tài khoản doanh nghiệp.
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-2">2. Lấy thông tin API</h4>
              <p className="text-muted-foreground">
                Sau khi đăng nhập, vào phần Cài đặt {'>'} API Keys để lấy Client ID, API Key và Checksum Key.
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-2">3. Thiết lập Webhook</h4>
              <p className="text-muted-foreground">
                Cấu hình webhook URL trong dashboard PayOS để nhận thông báo thanh toán.
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-2">4. Cấu hình Secrets</h4>
              <Alert className={secretsConfigured ? "border-green-200 bg-green-50" : ""}>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {secretsConfigured ? (
                    <>
                      <strong className="text-green-600">✓ Secrets đã được cấu hình:</strong>
                      <ul className="list-disc list-inside mt-2 space-y-1">
                        <li>PAYOS_CLIENT_ID</li>
                        <li>PAYOS_API_KEY</li>
                        <li>PAYOS_CHECKSUM_KEY</li>
                        <li>PAYOS_PARTNER_CODE</li>
                      </ul>
                      <p className="mt-2 text-green-600">
                        Secrets đã sẵn sàng. PayOS có thể sử dụng ngay.
                      </p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        <strong>Lưu ý:</strong> Nếu gặp lỗi "Cổng thanh toán không tồn tại hoặc đã tạm dừng" (error 214), 
                        vui lòng kiểm tra tài khoản PayOS và đảm bảo cổng thanh toán đã được kích hoạt trên dashboard PayOS.
                      </p>
                    </>
                  ) : (
                    <>
                      <strong>Quan trọng:</strong> Sau khi nhập thông tin API ở trên, bạn cần thêm secrets vào Supabase:
                      <ul className="list-disc list-inside mt-2 space-y-1">
                        <li>PAYOS_CLIENT_ID</li>
                        <li>PAYOS_API_KEY</li>
                        <li>PAYOS_CHECKSUM_KEY</li>
                        <li>PAYOS_PARTNER_CODE (mặc định: PEGA)</li>
                      </ul>
                      <p className="mt-2">
                        Secrets này cần được thêm vào Supabase Edge Functions để edge function có thể sử dụng. 
                        Vui lòng liên hệ quản trị viên hệ thống để được hỗ trợ thêm secrets.
                      </p>
                    </>
                  )}
                </AlertDescription>
              </Alert>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
