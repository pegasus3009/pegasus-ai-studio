import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Upload, Wallet, Building2, Coins, Check, Zap } from "lucide-react";
import { PaymentQRCode } from "@/components/PaymentQRCode";

interface QuotaPackage {
  id: string;
  name: string;
  quota_amount: number;
  price: number;
  description: string;
}

interface PaymentSettings {
  payment_method: string;
  is_enabled: boolean;
  wallet_address: string | null;
  bank_details: any;
  instructions: string | null;
}

interface Transaction {
  id: string;
  transaction_type: string;
  payment_method: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  admin_note: string | null;
  quota_packages?: {
    name: string;
    quota_amount: number;
  };
}

export default function TopUp() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [quotaPackages, setQuotaPackages] = useState<QuotaPackage[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<QuotaPackage | null>(null);
  const [transactionProof, setTransactionProof] = useState<File | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchQuotaPackages();
    fetchPaymentSettings();
    fetchTransactions();

    // Check for completed transactions and auto-refresh
    const checkInterval = setInterval(() => {
      checkTransactionStatus();
    }, 10000); // Check every 10 seconds

    return () => clearInterval(checkInterval);
  }, [user, navigate]);

  const fetchQuotaPackages = async () => {
    const { data, error } = await supabase
      .from("quota_packages")
      .select("*")
      .eq("is_active", true)
      .order("quota_amount", { ascending: true });

    if (error) {
      console.error("Error fetching packages:", error);
      return;
    }

    setQuotaPackages(data || []);
    if (data && data.length > 0) {
      setSelectedPackage(data[0]);
    }
  };

  const fetchPaymentSettings = async () => {
    const { data, error } = await supabase
      .from("payment_settings")
      .select("*")
      .eq("is_enabled", true);

    if (error) {
      console.error("Error fetching payment settings:", error);
      return;
    }

    setPaymentSettings(data || []);
  };

  const fetchTransactions = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("payment_transactions")
      .select(`
        *,
        quota_packages (name, quota_amount)
      `)
      .eq("user_id", user.id)
      .eq("transaction_type", "quota_topup")
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      console.error("Error fetching transactions:", error);
      return;
    }

    setTransactions(data || []);
  };

  const checkTransactionStatus = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("payment_transactions")
      .select("*, quota_packages (name, quota_amount)")
      .eq("user_id", user.id)
      .eq("transaction_type", "quota_topup")
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      console.error("Error checking transaction:", error);
      return;
    }

    if (data && data.length > 0) {
      const latestCompleted = data[0];
      const completedRecently = new Date(latestCompleted.created_at) > new Date(Date.now() - 60000); // Within last 1 minute

      if (completedRecently && latestCompleted.quota_packages) {
        toast.success(`Đã thêm ${latestCompleted.quota_packages.quota_amount} ảnh vào tài khoản của bạn!`);
        fetchTransactions(); // Refresh transaction list
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setTransactionProof(e.target.files[0]);
    }
  };

  const uploadProof = async (file: File): Promise<string | null> => {
    const fileExt = file.name.split(".").pop();
    const fileName = `${user!.id}/${Date.now()}.${fileExt}`;
    
    const { error: uploadError } = await supabase.storage
      .from("payment-proofs")
      .upload(fileName, file);

    if (uploadError) {
      console.error("Error uploading proof:", uploadError);
      toast.error("Không thể upload chứng từ");
      return null;
    }

    // Get signed URL instead of public URL for security
    const { data: signedUrlData, error: signedUrlError } = await supabase.functions.invoke(
      'get-payment-proof-url',
      {
        body: { fileName },
      }
    );

    if (signedUrlError || !signedUrlData?.signedUrl) {
      console.error("Error getting signed URL:", signedUrlError);
      toast.error("Không thể lấy URL ảnh");
      return null;
    }

    return signedUrlData.signedUrl;
  };

  const handleSubmitPayment = async (paymentMethod: string) => {
    if (!user || !transactionProof || !selectedPackage) {
      toast.error("Vui lòng chọn gói và ảnh chứng từ");
      return;
    }

    setLoading(true);
    try {
      const proofUrl = await uploadProof(transactionProof);
      if (!proofUrl) {
        setLoading(false);
        return;
      }

      const { error } = await supabase
        .from("payment_transactions")
        .insert([{
          user_id: user.id,
          transaction_type: "quota_topup",
          quota_package_id: selectedPackage.id,
          payment_method: paymentMethod,
          amount: selectedPackage.price,
          transaction_proof: proofUrl,
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          subscription_plan: "quota_topup"
        }]);

      if (error) throw error;

      toast.success("Đã gửi yêu cầu mua quota! Chúng tôi sẽ xác nhận trong vòng 24h.");
      setTransactionProof(null);
      fetchTransactions();
    } catch (error) {
      console.error("Error submitting payment:", error);
      toast.error("Có lỗi xảy ra, vui lòng thử lại");
    } finally {
      setLoading(false);
    }
  };

  const getPaymentMethodIcon = (method: string) => {
    switch (method) {
      case "momo": return <Wallet className="h-5 w-5 text-pink-500" />;
      case "zalopay": return <Wallet className="h-5 w-5 text-blue-500" />;
      case "vnpay": return <Building2 className="h-5 w-5 text-red-500" />;
      case "crypto": return <Wallet className="h-5 w-5" />;
      case "pi_coin": return <Coins className="h-5 w-5" />;
      case "bank_transfer": return <Building2 className="h-5 w-5" />;
      default: return null;
    }
  };

  const getPaymentMethodName = (method: string) => {
    switch (method) {
      case "momo": return "Momo";
      case "zalopay": return "ZaloPay";
      case "vnpay": return "VNPay QR";
      case "crypto": return "Cryptocurrency";
      case "pi_coin": return "Pi Coin";
      case "bank_transfer": return "Bank Transfer";
      default: return method;
    }
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      pending: "bg-yellow-500/10 text-yellow-500",
      completed: "bg-green-500/10 text-green-500",
      rejected: "bg-red-500/10 text-red-500",
      expired: "bg-gray-500/10 text-gray-500"
    };
    return badges[status as keyof typeof badges] || badges.pending;
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2">Mua thêm Quota</h1>
          <p className="text-muted-foreground">Không muốn nâng cấp Premium? Mua thêm quota xử lý ảnh</p>
        </div>

        {/* Package Selection */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {quotaPackages.map((pkg) => (
            <Card
              key={pkg.id}
              className={`p-6 cursor-pointer transition-all hover:shadow-lg ${
                selectedPackage?.id === pkg.id ? "ring-2 ring-primary" : ""
              }`}
              onClick={() => setSelectedPackage(pkg)}
            >
              <div className="text-center">
                {selectedPackage?.id === pkg.id && (
                  <div className="flex justify-center mb-2">
                    <div className="bg-primary text-primary-foreground rounded-full p-1">
                      <Check className="h-4 w-4" />
                    </div>
                  </div>
                )}
                <Zap className="h-8 w-8 mx-auto mb-3 text-primary" />
                <h3 className="text-xl font-bold mb-2">{pkg.name}</h3>
                <div className="text-3xl font-bold text-primary mb-2">${pkg.price}</div>
                <p className="text-sm text-muted-foreground mb-3">{pkg.description}</p>
                <div className="text-xs text-muted-foreground">
                  ${(pkg.price / pkg.quota_amount).toFixed(2)}/ảnh
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Payment Methods */}
        <Card className="p-6 mb-8">
          <h2 className="text-2xl font-bold mb-6">Chọn phương thức thanh toán</h2>
          <Tabs defaultValue={paymentSettings[0]?.payment_method || "momo"}>
            <TabsList className="grid w-full grid-cols-3 mb-6">
              {paymentSettings.slice(0, 3).map((setting) => (
                <TabsTrigger key={setting.payment_method} value={setting.payment_method}>
                  <div className="flex items-center gap-2">
                    {getPaymentMethodIcon(setting.payment_method)}
                    <span className="hidden sm:inline">{getPaymentMethodName(setting.payment_method)}</span>
                  </div>
                </TabsTrigger>
              ))}
            </TabsList>

            {paymentSettings.map((setting) => (
              <TabsContent key={setting.payment_method} value={setting.payment_method}>
                <div className="space-y-4">
                  {/* QR Code Display */}
                  {selectedPackage && (setting.payment_method === "bank_transfer" || setting.payment_method === "momo") && (
                    <PaymentQRCode
                      paymentMethod={setting.payment_method}
                      amount={selectedPackage.price}
                      currency="VND"
                      bankDetails={setting.bank_details}
                      walletAddress={setting.wallet_address || undefined}
                    />
                  )}

                  <div className="bg-muted p-4 rounded-lg">
                    <p className="text-sm mb-4">{setting.instructions}</p>
                    
                    {setting.wallet_address && (
                      <div className="space-y-2">
                        <Label>Số điện thoại / Địa chỉ ví</Label>
                        <div className="flex items-center gap-2">
                          <Input value={setting.wallet_address} readOnly />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              navigator.clipboard.writeText(setting.wallet_address!);
                              toast.success("Đã copy!");
                            }}
                          >
                            Copy
                          </Button>
                        </div>
                      </div>
                    )}

                    {setting.bank_details && (
                      <div className="space-y-2 mt-4">
                        {setting.bank_details.bank_name && (
                          <div>
                            <Label className="text-xs">Ngân hàng</Label>
                            <p className="font-mono">{setting.bank_details.bank_name}</p>
                          </div>
                        )}
                        {setting.bank_details.account_number && (
                          <div>
                            <Label className="text-xs">Số tài khoản</Label>
                            <p className="font-mono">{setting.bank_details.account_number}</p>
                          </div>
                        )}
                        {setting.bank_details.account_name && (
                          <div>
                            <Label className="text-xs">Chủ tài khoản</Label>
                            <p className="font-mono">{setting.bank_details.account_name}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="proof">Upload ảnh chứng từ thanh toán</Label>
                    <Input
                      id="proof"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                  </div>

                  <Button
                    onClick={() => handleSubmitPayment(setting.payment_method)}
                    disabled={loading || !transactionProof || !selectedPackage}
                    className="w-full"
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    {loading ? "Đang xử lý..." : `Thanh toán $${selectedPackage?.price || 0}`}
                  </Button>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </Card>

        {/* Transaction History */}
        {transactions.length > 0 && (
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">Lịch sử mua quota</h2>
            <div className="space-y-4">
              {transactions.map((transaction) => (
                <div key={transaction.id} className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div className="flex items-center gap-4">
                    {getPaymentMethodIcon(transaction.payment_method)}
                    <div>
                      <p className="font-semibold">
                        {transaction.quota_packages?.name} - {transaction.quota_packages?.quota_amount} ảnh
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(transaction.created_at).toLocaleDateString("vi-VN")}
                      </p>
                      {transaction.admin_note && (
                        <p className="text-sm text-muted-foreground mt-1">
                          Ghi chú: {transaction.admin_note}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">
                      {transaction.currency === 'VND' 
                        ? `${transaction.amount.toLocaleString('vi-VN')}đ`
                        : `$${transaction.amount}`
                      }
                    </p>
                    <span className={`inline-block px-2 py-1 rounded text-xs font-semibold ${getStatusBadge(transaction.status)}`}>
                      {transaction.status === "pending" && "Đang xử lý"}
                      {transaction.status === "completed" && "Đã duyệt"}
                      {transaction.status === "rejected" && "Bị từ chối"}
                      {transaction.status === "expired" && "Hết hạn"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
