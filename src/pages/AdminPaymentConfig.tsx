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

  const handleBankDetailsChange = (configId: string, field: string, value: string) => {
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

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("check-bank-transaction", {
        body: {
          bank_bin: config.bank_details.bank_bin,
          account_number: config.bank_details.account_number,
          test_mode: true
        }
      });

      if (error) throw error;

      if (data.success) {
        toast.success("Kết nối API ngân hàng thành công!");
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
          <h4 className="font-semibold mb-2">Lưu ý về API ngân hàng</h4>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>Hệ thống sẽ tự động kiểm tra giao dịch mới mỗi 5 phút</li>
            <li>Chỉ các giao dịch khớp đúng số tiền và nội dung mới được duyệt tự động</li>
            <li>Bạn vẫn có thể duyệt thủ công các giao dịch trong trang Quản lý thanh toán</li>
          </ul>
        </Card>
      </div>
    </AdminLayout>
  );
}
