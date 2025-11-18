import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Bitcoin, CheckCircle2, AlertCircle, ExternalLink } from "lucide-react";
import { useAdminCheck } from "@/hooks/useAdminCheck";

interface NowPaymentsConfig {
  enabled: boolean;
  default_currency: string;
  supported_currencies: string[];
  min_amount_usd: number;
  instructions: string;
}

export default function AdminNowPaymentsConfig() {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<NowPaymentsConfig>({
    enabled: true,
    default_currency: 'USDT',
    supported_currencies: ['BTC', 'ETH', 'USDT', 'BNB', 'LTC'],
    min_amount_usd: 10,
    instructions: 'Thanh toán qua cổng NowPayments - Hỗ trợ nhiều loại tiền điện tử'
  });
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!adminLoading && !isAdmin) {
      navigate("/");
      return;
    }
    if (isAdmin) {
      fetchConfig();
    }
  }, [isAdmin, adminLoading, navigate]);

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('system_settings')
        .select('setting_value')
        .eq('setting_key', 'nowpayments_config')
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data?.setting_value) {
        setConfig(data.setting_value as unknown as NowPaymentsConfig);
      }
    } catch (error) {
      console.error('Error fetching config:', error);
      toast.error('Không thể tải cấu hình');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Check if config exists
      const { data: existing } = await supabase
        .from('system_settings')
        .select('id')
        .eq('setting_key', 'nowpayments_config')
        .single();

      if (existing) {
        // Update
        const { error } = await supabase
          .from('system_settings')
          .update({
            setting_value: config as any,
            updated_at: new Date().toISOString()
          })
          .eq('setting_key', 'nowpayments_config');

        if (error) throw error;
      } else {
        // Insert
        const { error } = await supabase
          .from('system_settings')
          .insert({
            setting_key: 'nowpayments_config',
            setting_value: config as any
          });

        if (error) throw error;
      }

      // Update payment_settings
      await supabase
        .from('payment_settings')
        .update({
          is_enabled: config.enabled,
          instructions: config.instructions,
          bank_details: {
            provider: 'nowpayments',
            supported_currencies: config.supported_currencies,
            min_amount_usd: config.min_amount_usd
          }
        })
        .eq('payment_method', 'crypto');

      toast.success('Đã lưu cấu hình NowPayments');
    } catch (error: any) {
      console.error('Error saving config:', error);
      toast.error(error.message || 'Không thể lưu cấu hình');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTestResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('get-crypto-min', {
        body: { currency: config.default_currency }
      });

      if (error) throw error;

      setTestResult({
        success: true,
        message: `Kết nối thành công! Min amount: $${data.minAmount} USD`
      });
      toast.success('Kết nối NowPayments thành công');
    } catch (error: any) {
      setTestResult({
        success: false,
        message: error.message || 'Không thể kết nối NowPayments'
      });
      toast.error('Kết nối thất bại');
    }
  };

  if (adminLoading || loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Bitcoin className="w-8 h-8" />
            Cấu hình NowPayments
          </h1>
          <p className="text-muted-foreground mt-2">
            Quản lý thanh toán crypto qua cổng NowPayments
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Thông tin API</CardTitle>
            <CardDescription>
              API keys được cấu hình qua biến môi trường (NOWPAYMENTS_API_KEY, NOWPAYMENTS_IPN_SECRET)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <p className="font-medium">NOWPAYMENTS_API_KEY</p>
                <p className="text-sm text-muted-foreground">API key để tạo thanh toán</p>
              </div>
              <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Đã cấu hình
              </Badge>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <p className="font-medium">NOWPAYMENTS_IPN_SECRET</p>
                <p className="text-sm text-muted-foreground">Secret key để xác thực webhook</p>
              </div>
              <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Đã cấu hình
              </Badge>
            </div>

            <Button onClick={handleTestConnection} variant="outline" className="w-full">
              <ExternalLink className="w-4 h-4 mr-2" />
              Kiểm tra kết nối API
            </Button>

            {testResult && (
              <div className={`p-4 rounded-lg ${testResult.success ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                <div className="flex items-start gap-2">
                  {testResult.success ? (
                    <CheckCircle2 className="w-5 h-5 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 mt-0.5" />
                  )}
                  <p className="text-sm">{testResult.message}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cấu hình thanh toán</CardTitle>
            <CardDescription>
              Tùy chỉnh các thông số cho thanh toán crypto
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="enabled">Kích hoạt thanh toán crypto</Label>
                <p className="text-sm text-muted-foreground">
                  Cho phép người dùng thanh toán bằng crypto
                </p>
              </div>
              <Switch
                id="enabled"
                checked={config.enabled}
                onCheckedChange={(checked) => setConfig({ ...config, enabled: checked })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="default_currency">Tiền điện tử mặc định</Label>
              <Input
                id="default_currency"
                value={config.default_currency}
                onChange={(e) => setConfig({ ...config, default_currency: e.target.value })}
                placeholder="USDT"
              />
              <p className="text-xs text-muted-foreground">
                Tiền điện tử được chọn mặc định cho người dùng
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="min_amount">Số tiền tối thiểu (USD)</Label>
              <Input
                id="min_amount"
                type="number"
                value={config.min_amount_usd}
                onChange={(e) => setConfig({ ...config, min_amount_usd: Number(e.target.value) })}
                placeholder="10"
              />
              <p className="text-xs text-muted-foreground">
                Số tiền tối thiểu cho mỗi giao dịch
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="supported_currencies">Tiền điện tử hỗ trợ</Label>
              <Input
                id="supported_currencies"
                value={config.supported_currencies.join(', ')}
                onChange={(e) => setConfig({ 
                  ...config, 
                  supported_currencies: e.target.value.split(',').map(c => c.trim()).filter(Boolean)
                })}
                placeholder="BTC, ETH, USDT, BNB, LTC"
              />
              <p className="text-xs text-muted-foreground">
                Danh sách các loại tiền được chấp nhận (phân tách bằng dấu phẩy)
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="instructions">Hướng dẫn thanh toán</Label>
              <Input
                id="instructions"
                value={config.instructions}
                onChange={(e) => setConfig({ ...config, instructions: e.target.value })}
                placeholder="Nhập hướng dẫn..."
              />
              <p className="text-xs text-muted-foreground">
                Hướng dẫn hiển thị cho người dùng
              </p>
            </div>

            <Button 
              onClick={handleSave} 
              disabled={saving}
              className="w-full"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                'Lưu cấu hình'
              )}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-primary" />
              Hướng dẫn cấu hình
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="font-medium mb-1">1. Tạo tài khoản NowPayments</p>
              <p className="text-muted-foreground">
                Đăng ký tài khoản tại{' '}
                <a href="https://nowpayments.io" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  nowpayments.io
                </a>
              </p>
            </div>
            <div>
              <p className="font-medium mb-1">2. Lấy API Keys</p>
              <p className="text-muted-foreground">
                Trong dashboard NowPayments, lấy API Key và IPN Secret Key
              </p>
            </div>
            <div>
              <p className="font-medium mb-1">3. Cấu hình biến môi trường</p>
              <p className="text-muted-foreground">
                Thêm NOWPAYMENTS_API_KEY và NOWPAYMENTS_IPN_SECRET vào Lovable secrets
              </p>
            </div>
            <div>
              <p className="font-medium mb-1">4. Cấu hình Webhook</p>
              <p className="text-muted-foreground">
                Trong NowPayments dashboard, thêm webhook URL:{' '}
                <code className="bg-background px-2 py-0.5 rounded text-xs">
                  https://[your-domain]/functions/v1/crypto-webhook
                </code>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
