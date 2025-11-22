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
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { useLanguage } from "@/contexts/LanguageContext";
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
    vietqr_client_id?: string;
    vietqr_api_key?: string;
    vietqr_client_id_encrypted?: string;
    vietqr_api_key_encrypted?: string;
    auto_check_enabled?: boolean;
  } | null;
  instructions: string | null;
}

export default function AdminPaymentConfig() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdminCheck();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [configs, setConfigs] = useState<PaymentConfig[]>([]);

  useEffect(() => {
    if (!adminLoading && isAdmin && user) {
      fetchConfigs();
    }
  }, [isAdmin, adminLoading, user]);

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
        vietqr_client_id?: string;
        vietqr_api_key?: string;
        vietqr_client_id_encrypted?: string;
        vietqr_api_key_encrypted?: string;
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

  const handleSaveBankConfig = async (config: PaymentConfig) => {
    setLoading(true);
    try {
      // Check session first
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        toast.error('Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
        navigate('/auth');
        return;
      }

      let updatedBankDetails = { ...config.bank_details };

      // If there are VietQR credentials to encrypt
      if (config.bank_details?.vietqr_client_id && config.bank_details?.vietqr_api_key) {
        console.log('🔐 Encrypting VietQR credentials...');
        
        const { data: encryptedData, error: encryptError } = await supabase.functions.invoke('encrypt-vietqr-credentials', {
          body: {
            clientId: config.bank_details.vietqr_client_id,
            apiKey: config.bank_details.vietqr_api_key
          }
        });

        if (encryptError) {
          console.error('Encryption error:', encryptError);
          toast.error('Không thể mã hóa credentials: ' + (encryptError.message || 'Unknown error'));
          return;
        }

        console.log('✅ Encryption successful');
        
        updatedBankDetails = {
          ...updatedBankDetails,
          vietqr_client_id_encrypted: encryptedData.encrypted_client_id,
          vietqr_api_key_encrypted: encryptedData.encrypted_api_key,
          // Remove plaintext values
          vietqr_client_id: undefined,
          vietqr_api_key: undefined
        };
      }

      // Remove undefined fields
      const cleanedDetails: any = {};
      Object.entries(updatedBankDetails).forEach(([key, value]) => {
        if (value !== undefined) {
          cleanedDetails[key] = value;
        }
      });
      updatedBankDetails = cleanedDetails;

      await handleUpdateConfig(config.id, {
        bank_details: updatedBankDetails,
        instructions: config.instructions
      });
    } catch (error) {
      console.error('Error saving bank config:', error);
      toast.error('Có lỗi xảy ra khi lưu cấu hình');
    } finally {
      setLoading(false);
    }
  };

  const handleTestBankAPI = async (config: PaymentConfig) => {
    if (!config.bank_details?.bank_bin || !config.bank_details?.account_number) {
      toast.error("Vui lòng cấu hình đầy đủ thông tin ngân hàng");
      return;
    }

    // Check if VietQR API is configured (check for encrypted credentials)
    const hasVietQRConfig = config.bank_details?.vietqr_client_id_encrypted && config.bank_details?.vietqr_api_key_encrypted;
    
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
                        placeholder={t('admin_payment.bank_name_placeholder', 'Vietcombank, VPBank, Techcombank...')}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Mã BIN ngân hàng (cho VietQR)</Label>
                       <Input
                        value={bankConfig.bank_details?.bank_bin || ""}
                        onChange={(e) =>
                          handleBankDetailsChange(bankConfig.id, "bank_bin", e.target.value)
                        }
                        placeholder={t('admin_payment.bank_bin_placeholder', '970415, 970423, 970407...')}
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
                        placeholder={t('admin_payment.account_number_placeholder', '1234567890')}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Chủ tài khoản</Label>
                       <Input
                        value={bankConfig.bank_details?.account_name || ""}
                        onChange={(e) =>
                          handleBankDetailsChange(bankConfig.id, "account_name", e.target.value)
                        }
                        placeholder={t('admin_payment.account_name_placeholder', 'NGUYEN VAN A')}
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
                        placeholder={t('admin_payment.payment_instructions_placeholder', 'Quét mã QR hoặc chuyển khoản theo thông tin bên dưới...')}
                        rows={4}
                      />
                    </div>

                    {/* VietQR API Configuration */}
                    <div className="border-t pt-6 mt-6">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-lg font-semibold">Cấu hình VietQR API (Tự động kiểm tra giao dịch)</h4>
                        {bankConfig.bank_details?.vietqr_client_id_encrypted && bankConfig.bank_details?.vietqr_api_key_encrypted ? (
                          <div className="flex items-center gap-2 text-sm">
                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                            <span className="text-green-600 dark:text-green-400 font-medium">Encrypted & Configured</span>
                          </div>
                        ) : bankConfig.bank_details?.vietqr_client_id && bankConfig.bank_details?.vietqr_api_key ? (
                          <div className="flex items-center gap-2 text-sm">
                            <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
                            <span className="text-yellow-600 dark:text-yellow-400 font-medium">Not Encrypted (Save to encrypt)</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-sm">
                            <div className="w-2 h-2 rounded-full bg-gray-500" />
                            <span className="text-gray-600 dark:text-gray-400 font-medium">Not Configured</span>
                          </div>
                        )}
                      </div>

                      {/* Webhook URL */}
                      <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
                        <p className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-2">
                          <strong>Webhook URL</strong> (Cấu hình trong VietQR Dashboard)
                        </p>
                        <div className="flex items-center gap-2">
                          <code className="flex-1 bg-white dark:bg-gray-900 px-3 py-2 rounded text-xs font-mono border">
                            {`${window.location.origin.replace(/^https?:\/\/[^.]+\.lovableproject\.com/, 'https://dlufwapfmnjasqzwwvkk.supabase.co')}/functions/v1/vietqr-webhook`}
                          </code>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              navigator.clipboard.writeText(
                                `${window.location.origin.replace(/^https?:\/\/[^.]+\.lovableproject\.com/, 'https://dlufwapfmnjasqzwwvkk.supabase.co')}/functions/v1/vietqr-webhook`
                              );
                              toast.success("Đã copy webhook URL");
                            }}
                          >
                            Copy
                          </Button>
                        </div>
                        <p className="text-xs text-blue-700 dark:text-blue-300 mt-2">
                          Cấu hình URL này trong VietQR Dashboard để nhận thông báo tức thì khi có giao dịch mới
                        </p>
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
                            placeholder={
                              bankConfig.bank_details?.vietqr_client_id_encrypted 
                                ? "********** (Encrypted)"
                                : "Nhập Client ID từ VietQR"
                            }
                            disabled={!!bankConfig.bank_details?.vietqr_client_id_encrypted}
                          />
                          {bankConfig.bank_details?.vietqr_client_id_encrypted && (
                            <p className="text-xs text-green-600 dark:text-green-400">
                              ✓ Client ID được mã hóa an toàn
                            </p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label>VietQR API Key</Label>
                          <Input
                            type="password"
                            value={bankConfig.bank_details?.vietqr_api_key || ""}
                            onChange={(e) =>
                              handleBankDetailsChange(bankConfig.id, "vietqr_api_key", e.target.value)
                            }
                            placeholder={
                              bankConfig.bank_details?.vietqr_api_key_encrypted 
                                ? "********** (Encrypted)"
                                : "Nhập API Key từ VietQR"
                            }
                            disabled={!!bankConfig.bank_details?.vietqr_api_key_encrypted}
                          />
                          {bankConfig.bank_details?.vietqr_api_key_encrypted ? (
                            <p className="text-xs text-green-600 dark:text-green-400">
                              ✓ API Key được mã hóa an toàn
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              API Key sẽ được mã hóa tự động khi lưu
                            </p>
                          )}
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
