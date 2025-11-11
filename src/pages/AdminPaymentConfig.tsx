import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Save, Building2, Wallet, RefreshCw } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface PaymentConfig {
  id: string;
  payment_method: string;
  is_enabled: boolean;
  wallet_address: string | null;
  bank_details: {
    bank_name?: string;
    bank_bin?: string;
    account_number?: string;
    account_name?: string;
    payos_link?: string;
    payos_link_30000?: string;
    payos_link_100000?: string;
    payos_link_125000?: string;
    payos_link_250000?: string;
    payos_link_500000?: string;
    vietqr_client_id?: string;
    vietqr_api_key?: string;
    auto_check_enabled?: boolean;
  } | null;
  instructions: string | null;
}

export default function AdminPaymentConfig() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [configs, setConfigs] = useState<PaymentConfig[]>([]);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    checkAdminAndFetch();
  }, [user, navigate]);

  const checkAdminAndFetch = async () => {
    if (!user) return;

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .single();

    if (!roleData || roleData.role !== "admin") {
      toast.error("Bạn không có quyền truy cập trang này");
      navigate("/");
      return;
    }

    fetchConfigs();
  };

  const fetchConfigs = async () => {
    const { data, error } = await supabase
      .from("payment_settings")
      .select("*")
      .order("payment_method");

    if (error) {
      console.error("Error fetching configs:", error);
      toast.error("Không thể tải cấu hình");
      return;
    }

    // Cast and transform the data to match PaymentConfig type
    const transformedData = (data || []).map(item => ({
      ...item,
      bank_details: item.bank_details as {
        bank_name?: string;
        bank_bin?: string;
        account_number?: string;
        account_name?: string;
        payos_link?: string;
        payos_link_30000?: string;
        payos_link_100000?: string;
        payos_link_125000?: string;
        payos_link_250000?: string;
        payos_link_500000?: string;
        vietqr_client_id?: string;
        vietqr_api_key?: string;
        auto_check_enabled?: boolean;
      } | null
    }));

    setConfigs(transformedData);
  };

  const handleUpdateConfig = async (configId: string, updates: Partial<PaymentConfig>) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from("payment_settings")
        .update(updates)
        .eq("id", configId);

      if (error) throw error;

      toast.success("Đã cập nhật cấu hình");
      fetchConfigs();
    } catch (error) {
      console.error("Error updating config:", error);
      toast.error("Có lỗi xảy ra");
    } finally {
      setLoading(false);
    }
  };

  const handleBankDetailsChange = (configId: string, field: string, value: string | boolean) => {
    setConfigs(prev => prev.map(config => {
      if (config.id === configId) {
        return {
          ...config,
          bank_details: {
            ...config.bank_details,
            [field]: value
          }
        };
      }
      return config;
    }));
  };

  const handleSaveBankConfig = (config: PaymentConfig) => {
    handleUpdateConfig(config.id, {
      bank_details: config.bank_details,
      instructions: config.instructions
    });
  };

  const handleTestBankAPI = async (config: PaymentConfig) => {
    if (!config.bank_details?.bank_bin || !config.bank_details?.account_number) {
      toast.error("Vui lòng cấu hình đầy đủ thông tin ngân hàng");
      return;
    }

    // Check if VietQR API is configured
    const hasVietQRConfig = config.bank_details?.vietqr_client_id && config.bank_details?.vietqr_api_key;
    
    if (!hasVietQRConfig) {
      toast.warning("Chưa cấu hình VietQR API. Hệ thống sẽ sử dụng chế độ giả lập.");
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("check-bank-transaction", {
        body: {
          bank_bin: config.bank_details.bank_bin,
          account_number: config.bank_details.account_number,
          vietqr_client_id: config.bank_details.vietqr_client_id,
          vietqr_api_key: config.bank_details.vietqr_api_key,
          test_mode: true
        }
      });

      if (error) throw error;

      if (data.success) {
        toast.success(hasVietQRConfig ? "Kết nối VietQR API thành công!" : "Test mode: Cấu hình hợp lệ");
      } else {
        toast.error(data.message || "Không thể kết nối API");
      }
    } catch (error) {
      console.error("Error testing bank API:", error);
      toast.error("Lỗi kết nối API ngân hàng");
    } finally {
      setLoading(false);
    }
  };

  const bankConfig = configs.find(c => c.payment_method === "bank_transfer");
  const momoConfig = configs.find(c => c.payment_method === "momo");

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Cấu hình thanh toán</h1>
            <p className="text-muted-foreground">Quản lý thông tin QR code và API xác minh giao dịch</p>
          </div>
        </div>

        <Tabs defaultValue="bank" className="space-y-6">
          <TabsList>
            <TabsTrigger value="bank">
              <Building2 className="h-4 w-4 mr-2" />
              Ngân hàng
            </TabsTrigger>
            <TabsTrigger value="momo">
              <Wallet className="h-4 w-4 mr-2" />
              Momo
            </TabsTrigger>
          </TabsList>

          {/* Bank Transfer Config */}
          <TabsContent value="bank">
            {bankConfig && (
              <Card className="p-6">
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold">Cấu hình chuyển khoản ngân hàng</h3>
                    <Switch
                      checked={bankConfig.is_enabled}
                      onCheckedChange={(checked) =>
                        handleUpdateConfig(bankConfig.id, { is_enabled: checked })
                      }
                    />
                  </div>

                  <div className="grid gap-4">
                    <div className="space-y-2">
                      <Label>Tên ngân hàng</Label>
                      <Input
                        value={bankConfig.bank_details?.bank_name || ""}
                        onChange={(e) =>
                          handleBankDetailsChange(bankConfig.id, "bank_name", e.target.value)
                        }
                        placeholder="Vietcombank, VPBank, Techcombank..."
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Mã BIN ngân hàng (cho VietQR)</Label>
                      <Input
                        value={bankConfig.bank_details?.bank_bin || ""}
                        onChange={(e) =>
                          handleBankDetailsChange(bankConfig.id, "bank_bin", e.target.value)
                        }
                        placeholder="970415, 970423, 970407..."
                      />
                      <p className="text-xs text-muted-foreground">
                        Mã BIN dùng để tạo VietQR. Xem danh sách tại{" "}
                        <a
                          href="https://vietqr.io/danh-sach-ma-ngan-hang"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          vietqr.io
                        </a>
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Số tài khoản</Label>
                      <Input
                        value={bankConfig.bank_details?.account_number || ""}
                        onChange={(e) =>
                          handleBankDetailsChange(bankConfig.id, "account_number", e.target.value)
                        }
                        placeholder="1234567890"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Chủ tài khoản</Label>
                      <Input
                        value={bankConfig.bank_details?.account_name || ""}
                        onChange={(e) =>
                          handleBankDetailsChange(bankConfig.id, "account_name", e.target.value)
                        }
                        placeholder="NGUYEN VAN A"
                      />
                    </div>

                    <div className="border-t pt-6 mt-6">
                      <h4 className="text-lg font-semibold mb-4">PayOS Payment Links (Theo từng gói)</h4>
                      <p className="text-sm text-muted-foreground mb-4">
                        📱 Cấu hình link PayOS tĩnh riêng cho từng gói credits. Khi người dùng chọn gói, hệ thống sẽ ưu tiên hiển thị link tĩnh này.
                      </p>
                      <div className="space-y-4">
                        {[30000, 100000, 125000, 250000, 500000].map(amount => (
                          <div key={amount} className="space-y-2">
                            <Label htmlFor={`payos_link_${amount}`} className="flex items-center gap-2">
                              <span className="font-medium">Gói {amount.toLocaleString('vi-VN')}đ</span>
                              {bankConfig.bank_details?.[`payos_link_${amount}` as keyof typeof bankConfig.bank_details] && (
                                <span className="text-xs text-green-600 dark:text-green-400">✓ Đã cấu hình</span>
                              )}
                            </Label>
                            <Input
                              id={`payos_link_${amount}`}
                              placeholder="https://pay.payos.vn/web/... hoặc https://qr.sepay.vn/..."
                              value={bankConfig.bank_details?.[`payos_link_${amount}` as keyof typeof bankConfig.bank_details] as string || ''}
                              onChange={(e) =>
                                handleBankDetailsChange(bankConfig.id, `payos_link_${amount}`, e.target.value)
                              }
                            />
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-3">
                        ⚠️ Nếu để trống, hệ thống sẽ tự động tạo VietQR với thông tin tài khoản ở trên.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Hướng dẫn thanh toán</Label>
                      <Textarea
                        value={bankConfig.instructions || ""}
                        onChange={(e) =>
                          setConfigs(prev =>
                            prev.map(c =>
                              c.id === bankConfig.id
                                ? { ...c, instructions: e.target.value }
                                : c
                            )
                          )
                        }
                        placeholder="Quét mã QR hoặc chuyển khoản theo thông tin bên dưới..."
                        rows={4}
                      />
                    </div>

                    {/* VietQR API Configuration */}
                    <div className="border-t pt-6 mt-6">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-lg font-semibold">Cấu hình VietQR API (Tự động kiểm tra giao dịch)</h4>
                        {bankConfig.bank_details?.vietqr_client_id && bankConfig.bank_details?.vietqr_api_key ? (
                          <div className="flex items-center gap-2 text-sm">
                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                            <span className="text-green-600 dark:text-green-400 font-medium">API Configured</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-sm">
                            <div className="w-2 h-2 rounded-full bg-yellow-500" />
                            <span className="text-yellow-600 dark:text-yellow-400 font-medium">Using Mock Mode</span>
                          </div>
                        )}
                      </div>
                      <div className="space-y-4">
                        <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                          <p className="text-sm text-blue-800 dark:text-blue-200 mb-2">
                            <strong>VietQR API</strong> cho phép tự động kiểm tra lịch sử giao dịch ngân hàng
                          </p>
                          <p className="text-xs text-blue-700 dark:text-blue-300">
                            Đăng ký API tại: <a href="https://www.vietqr.io" target="_blank" rel="noopener noreferrer" className="underline hover:no-underline">vietqr.io</a> hoặc <a href="https://api.vietqr.vn" target="_blank" rel="noopener noreferrer" className="underline hover:no-underline">api.vietqr.vn</a>
                          </p>
                        </div>
                        
                        <div className="space-y-2">
                          <Label>VietQR Client ID</Label>
                          <Input
                            value={bankConfig.bank_details?.vietqr_client_id || ""}
                            onChange={(e) =>
                              handleBankDetailsChange(bankConfig.id, "vietqr_client_id", e.target.value)
                            }
                            placeholder="Nhập Client ID từ VietQR"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>VietQR API Key</Label>
                          <Input
                            type="password"
                            value={bankConfig.bank_details?.vietqr_api_key || ""}
                            onChange={(e) =>
                              handleBankDetailsChange(bankConfig.id, "vietqr_api_key", e.target.value)
                            }
                            placeholder="Nhập API Key từ VietQR"
                          />
                          <p className="text-xs text-muted-foreground">
                            API Key sẽ được lưu an toàn và chỉ sử dụng để kiểm tra giao dịch
                          </p>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Switch
                            id="auto-check"
                            checked={bankConfig.bank_details?.auto_check_enabled || false}
                            onCheckedChange={(checked) =>
                              handleBankDetailsChange(bankConfig.id, "auto_check_enabled", checked)
                            }
                          />
                          <Label htmlFor="auto-check" className="cursor-pointer">
                            Bật tự động kiểm tra giao dịch qua VietQR API
                          </Label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={() => handleSaveBankConfig(bankConfig)}
                      disabled={loading}
                      className="flex-1"
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Lưu cấu hình
                    </Button>
                    <Button
                      onClick={() => handleTestBankAPI(bankConfig)}
                      disabled={loading}
                      variant="outline"
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Kiểm tra API
                    </Button>
                  </div>
                </div>
              </Card>
            )}
          </TabsContent>

          {/* Momo Config */}
          <TabsContent value="momo">
            {momoConfig && (
              <Card className="p-6">
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold">Cấu hình Momo</h3>
                    <Switch
                      checked={momoConfig.is_enabled}
                      onCheckedChange={(checked) =>
                        handleUpdateConfig(momoConfig.id, { is_enabled: checked })
                      }
                    />
                  </div>

                  <div className="grid gap-4">
                    <div className="space-y-2">
                      <Label>Số điện thoại Momo</Label>
                      <Input
                        value={momoConfig.wallet_address || ""}
                        onChange={(e) =>
                          setConfigs(prev =>
                            prev.map(c =>
                              c.id === momoConfig.id
                                ? { ...c, wallet_address: e.target.value }
                                : c
                            )
                          )
                        }
                        placeholder="0901234567"
                      />
                      <p className="text-xs text-muted-foreground">
                        Nhập số điện thoại đã đăng ký ví Momo. Người dùng sẽ quét mã QR để chuyển tiền trực tiếp vào ví này.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Hướng dẫn thanh toán</Label>
                      <Textarea
                        value={momoConfig.instructions || ""}
                        onChange={(e) =>
                          setConfigs(prev =>
                            prev.map(c =>
                              c.id === momoConfig.id
                                ? { ...c, instructions: e.target.value }
                                : c
                            )
                          )
                        }
                        placeholder="Quét mã QR Momo để thanh toán..."
                        rows={4}
                      />
                    </div>
                  </div>

                  <Button
                    onClick={() =>
                      handleUpdateConfig(momoConfig.id, {
                        wallet_address: momoConfig.wallet_address,
                        instructions: momoConfig.instructions
                      })
                    }
                    disabled={loading}
                    className="w-full"
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Lưu cấu hình
                  </Button>
                </div>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        <Card className="p-6 bg-muted/50">
          <h4 className="font-semibold mb-2">📚 Hướng dẫn tích hợp VietQR API</h4>
          <div className="space-y-3 text-sm text-muted-foreground">
            <div>
              <p className="font-medium text-foreground mb-1">Bước 1: Đăng ký VietQR API</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Truy cập <a href="https://www.vietqr.io" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">vietqr.io</a> hoặc <a href="https://api.vietqr.vn" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">api.vietqr.vn</a></li>
                <li>Đăng ký tài khoản và chọn gói API phù hợp</li>
                <li>Lấy Client ID và API Key từ dashboard</li>
              </ul>
            </div>
            
            <div>
              <p className="font-medium text-foreground mb-1">Bước 2: Cấu hình trong hệ thống</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Nhập đầy đủ thông tin ngân hàng (BIN, số TK, chủ TK)</li>
                <li>Điền Client ID và API Key từ VietQR</li>
                <li>Bật tự động kiểm tra giao dịch</li>
                <li>Nhấn "Kiểm tra API" để test kết nối</li>
              </ul>
            </div>

            <div>
              <p className="font-medium text-foreground mb-1">Bước 3: Test và vận hành</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Thử thanh toán test để kiểm tra tự động verified</li>
                <li>Xem logs trong trang Quản lý thanh toán</li>
                <li>Nếu không có VietQR API, hệ thống vẫn hoạt động với chế độ giả lập</li>
              </ul>
            </div>
          </div>
        </Card>

        <Card className="p-6 bg-muted/50">
          <h4 className="font-semibold mb-2">ℹ️ Lưu ý về tự động kiểm tra thanh toán</h4>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li><strong>Với VietQR API:</strong> Hệ thống tự động kiểm tra giao dịch ngân hàng thực (khuyên dùng)</li>
            <li><strong>Không có API:</strong> Sử dụng chế độ giả lập, có thể cần duyệt thủ công</li>
            <li>Chỉ các giao dịch khớp đúng số tiền và nội dung mới được duyệt tự động</li>
            <li>Bạn vẫn có thể duyệt thủ công các giao dịch trong trang Quản lý thanh toán</li>
          </ul>
        </Card>
      </div>
    </AdminLayout>
  );
}
