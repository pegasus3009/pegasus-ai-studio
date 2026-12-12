import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Zap, Star, CreditCard, Bitcoin, Building2, CheckCircle2, Clock, XCircle, Coins, Settings, AlertTriangle, QrCode } from "lucide-react";
import { VNPayPayment } from "@/components/VNPayPayment";
import { CryptoPayment } from "@/components/CryptoPayment";
import { CardPayment } from "@/components/CardPayment";
import { VietQRPayment } from "@/components/VietQRPayment";
import { useLanguage } from "@/contexts/LanguageContext";
import { useGeolocation } from "@/hooks/useGeolocation";
import { PiTopUp, PiPackagePay } from "@/components/PiTopUp";
import { isPiBrowser } from "@/lib/pi";

interface CreditPackage {
  id: string;
  name: string;
  credits: number;
  price_usd: number;
  price_vnd: number;
  bonus_percentage: number;
  is_popular: boolean;
  display_order: number;
}

interface Transaction {
  id: string;
  transaction_type: string;
  payment_method: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  subscription_plan: string;
  credits_added: number | null;
}

export default function TopUp() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { country } = useGeolocation();
  const navigate = useNavigate();
  const [creditPackages, setCreditPackages] = useState<CreditPackage[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<CreditPackage | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activeTab, setActiveTab] = useState<string>("");
  const [vnpayConfigured, setVnpayConfigured] = useState<boolean>(false);
  const [cryptoPaymentUrl, setCryptoPaymentUrl] = useState<string | null>(null);
  const [paymentSettings, setPaymentSettings] = useState<{
    vnpay: boolean;
    vietqr: boolean;
    bank: boolean;
    crypto: boolean;
    payos: boolean;
    pi: boolean;
  }>({
    vnpay: true,
    vietqr: true,
    bank: true,
    crypto: true,
    payos: false,
    pi: false
  });
  const [payosAvailable, setPayosAvailable] = useState<boolean>(true);
  
  // Hide crypto for Vietnamese users
  const isVietnamUser = country === 'VN';
  const showCrypto = paymentSettings.crypto && !isVietnamUser;

  // Auto-select valid package when switching to crypto tab
  useEffect(() => {
    if (activeTab === 'crypto' && selectedPackage && selectedPackage.price_usd < 20) {
      // Reset crypto payment URL when changing package
      setCryptoPaymentUrl(null);
      
      // Find first package >= $20
      const validPackage = creditPackages.find(pkg => pkg.price_usd >= 20);
      if (validPackage) {
        setSelectedPackage(validPackage);
        toast.info(t('topup.crypto_auto_select', `Đã tự động chọn gói ${validPackage.name} ($${validPackage.price_usd}) cho thanh toán Crypto`));
      } else {
        setSelectedPackage(null);
      }
    }
  }, [activeTab, selectedPackage, creditPackages, t]);

  // Reset crypto payment URL when package changes
  useEffect(() => {
    setCryptoPaymentUrl(null);
  }, [selectedPackage?.id]);

  // Check PayOS availability
  useEffect(() => {
    const checkPayOSAvailability = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('check-payos-config');
        if (!error && data) {
          // PayOS is available only if configured
          setPayosAvailable(data.isConfigured === true);
        }
      } catch (error) {
        console.error('Error checking PayOS:', error);
        setPayosAvailable(false);
      }
    };
    
    checkPayOSAvailability();
  }, []);

  // Fetch payment settings and detect default tab
  useEffect(() => {
    const fetchPaymentSettings = async () => {
      try {
        const { data, error } = await supabase
          .from('payment_settings')
          .select('payment_method, is_enabled');

        if (!error && data) {
          const settings = {
            vnpay: data.find(s => s.payment_method === 'vnpay')?.is_enabled ?? true,
            vietqr: data.find(s => s.payment_method === 'vietqr')?.is_enabled ?? true,
            bank: data.find(s => s.payment_method === 'bank_transfer')?.is_enabled ?? true,
            crypto: data.find(s => s.payment_method === 'crypto')?.is_enabled ?? true,
            payos: data.find(s => s.payment_method === 'payos')?.is_enabled ?? false,
            pi: data.find(s => s.payment_method === 'pi')?.is_enabled ?? false,
          };
          setPaymentSettings(settings);

          // Set default active tab to first enabled payment method
          const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
          const isVNTimezone = timezone.includes('Asia/Ho_Chi_Minh') || timezone.includes('Asia/Saigon');
          const language = navigator.language || (navigator as any).userLanguage;
          const isVNLanguage = language.startsWith('vi');

          if ((isVNTimezone || isVNLanguage) && settings.vietqr) {
            setActiveTab("vietqr");
          } else if (settings.payos && payosAvailable) {
            setActiveTab("payos");
          } else if (settings.vnpay) {
            setActiveTab("vnpay");
          } else if (settings.vietqr) {
            setActiveTab("vietqr");
          } else if (settings.bank) {
            setActiveTab("bank");
          } else if (settings.crypto) {
            setActiveTab("crypto");
          } else if (settings.pi) {
            setActiveTab("pi");
          }
        }
      } catch (error) {
        console.error('Error fetching payment settings:', error);
      }
    };

    fetchPaymentSettings();
  }, [payosAvailable]);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchCreditPackages();
    fetchTransactions();
    checkVNPayConfig();

    const checkInterval = setInterval(() => {
      fetchTransactions();
    }, 10000);

    return () => clearInterval(checkInterval);
  }, [user, navigate]);

  const checkVNPayConfig = async () => {
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", "vnpay_config")
        .maybeSingle();

      if (!error && data?.setting_value) {
        const config = data.setting_value as any;
        setVnpayConfigured(!!(config.encrypted_tmn_code && config.encrypted_hash_secret));
      }
    } catch (error) {
      console.error("Error checking VNPay config:", error);
    }
  };

  const fetchCreditPackages = async () => {
    const { data, error } = await supabase
      .from("credit_packages")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true });

    if (error) {
      console.error("Error fetching packages:", error);
      toast.error(t('topup.error.load_packages', 'Không thể tải danh sách gói credits'));
      return;
    }

    setCreditPackages(data || []);
    if (data && data.length > 0) {
      setSelectedPackage(data[0]);
    }
  };

  const fetchTransactions = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("user_id", user.id)
      .eq("transaction_type", "credit_purchase")
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) {
      console.error("Error fetching transactions:", error);
      return;
    }

    setTransactions(data || []);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case "pending":
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case "rejected":
      case "expired":
      case "failed":
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getTotalCredits = (pkg: CreditPackage) => {
    const bonus = Math.floor(pkg.credits * pkg.bonus_percentage / 100);
    return pkg.credits + bonus;
  };

  // Trong Pi Browser: chỉ thanh toán bằng Pi (U2A), giá hiển thị bằng Pi
  if (isPiBrowser()) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <PageBreadcrumb />
        <main className="container mx-auto max-w-5xl px-4 pb-12 pt-24">
          <div className="mb-8 text-center">
            <h1 className="mb-2 flex items-center justify-center gap-2 text-3xl font-bold">
              <Zap className="h-7 w-7 text-primary" /> Mua credits bằng Pi / Buy credits with Pi
            </h1>
            <p className="text-muted-foreground">Thanh toán an toàn qua ví Pi trong Pi Browser. / Secure payment via your Pi wallet.</p>
          </div>
          <PiTopUp onPaid={fetchTransactions} />
        </main>
      </div>
    );
  }

  if (!selectedPackage) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <PageBreadcrumb />
        <main className="container mx-auto px-4 pt-24 pb-12 flex items-center justify-center">
          <p className="text-muted-foreground">{t('common.loading', 'Đang tải...')}</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      <main className="container mx-auto px-4 pt-24 pb-12 max-w-6xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2 flex items-center justify-center gap-2">
            <Zap className="w-8 h-8 text-primary" />
            {t('topup.title', 'Mua Credits')}
          </h1>
          <p className="text-muted-foreground">
            {t('topup.subtitle', 'Nạp thêm credits để tiếp tục sử dụng dịch vụ')}
          </p>
        </div>

        {/* Credit Package Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {creditPackages
            .filter(pkg => activeTab !== 'crypto' || pkg.price_usd >= 20)
            .map((pkg) => {
            const totalCredits = getTotalCredits(pkg);
            const isSelected = selectedPackage?.id === pkg.id;
            const isCryptoEligible = pkg.price_usd >= 10;
            
            return (
              <Card
                key={pkg.id}
                className={`cursor-pointer transition-all hover:scale-105 ${
                  isSelected ? "ring-2 ring-primary shadow-xl" : "hover:shadow-lg"
                } ${pkg.is_popular ? "border-primary" : ""}`}
                onClick={() => setSelectedPackage(pkg)}
              >
                <CardHeader className="relative">
                  {pkg.is_popular && (
                    <Badge className="absolute -top-3 right-4 bg-gradient-to-r from-primary to-purple-600">
                      <Star className="w-3 h-3 mr-1" />
                      {t('topup.popular', 'Phổ biến')}
                    </Badge>
                  )}
                  {isCryptoEligible && (
                    <Badge variant="outline" className="absolute -top-3 left-4 bg-background">
                      <Bitcoin className="w-3 h-3 mr-1" />
                      Crypto
                    </Badge>
                  )}
                  <CardTitle className="text-2xl">{pkg.name}</CardTitle>
                  <CardDescription>
                    {pkg.bonus_percentage > 0 && (
                      <span className="text-primary font-semibold">
                        +{pkg.bonus_percentage}% {t('topup.bonus', 'bonus')}
                      </span>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-bold">{totalCredits}</span>
                      <span className="text-muted-foreground">{t('topup.credits', 'credits')}</span>
                    </div>
                    {pkg.bonus_percentage > 0 && (
                      <p className="text-sm text-muted-foreground">
                        {pkg.credits} + {Math.floor(pkg.credits * pkg.bonus_percentage / 100)} bonus
                      </p>
                    )}
                    <div className="pt-4 border-t">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">USD:</span>
                        <span className="font-semibold">${pkg.price_usd.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">VND:</span>
                        <span className="font-semibold">{pkg.price_vnd.toLocaleString('vi-VN')}₫</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
                <CardFooter>
                  {isSelected && (
                    <div className="flex items-center gap-2 text-primary w-full justify-center">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="text-sm font-medium">{t('topup.selected', 'Đã chọn')}</span>
                    </div>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>

        {/* Payment Methods */}
        <Card className="mb-12">
          <CardHeader>
            <CardTitle className="text-2xl">{t('topup.payment_methods', 'Phương thức thanh toán')}</CardTitle>
            <CardDescription>
              {t('topup.payment_desc', 'Chọn phương thức thanh toán phù hợp với bạn')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs 
              value={activeTab}
              onValueChange={(value) => {
                setActiveTab(value);
                // Auto-select crypto-eligible package when switching to crypto tab
                if (value === 'crypto' && selectedPackage && selectedPackage.price_usd < 10) {
                  const eligiblePackage = creditPackages.find(pkg => pkg.price_usd >= 10);
                  if (eligiblePackage) {
                    setSelectedPackage(eligiblePackage);
                    toast.info(t('topup.crypto_min_notice', 'Đã tự động chọn gói từ $10 trở lên cho thanh toán Crypto'));
                  } else {
                    toast.error(t('topup.no_crypto_packages', 'Không có gói nào từ $10 trở lên. Vui lòng chọn phương thức thanh toán khác.'));
                  }
                }
              }}
              className="w-full"
            >
              <TabsList className="flex h-auto w-full flex-wrap [&>button]:flex-1">
                {paymentSettings.vnpay && (
                  <TabsTrigger value="vnpay">
                    <CreditCard className="w-4 h-4 mr-2" />
                    VNPay
                  </TabsTrigger>
                )}
                {paymentSettings.vietqr && (
                  <TabsTrigger value="vietqr">
                    <QrCode className="w-4 h-4 mr-2" />
                    VietQR
                  </TabsTrigger>
                )}
                {paymentSettings.bank && (
                  <TabsTrigger value="bank">
                    <Building2 className="w-4 h-4 mr-2" />
                    {t('topup.bank_transfer', 'Chuyển khoản')}
                  </TabsTrigger>
                )}
                {showCrypto && (
                  <TabsTrigger value="crypto">
                    <Bitcoin className="w-4 h-4 mr-2" />
                    Crypto (≥$10)
                  </TabsTrigger>
                )}
                {paymentSettings.payos && payosAvailable && (
                  <TabsTrigger value="payos">
                    <CreditCard className="w-4 h-4 mr-2" />
                    PayOS
                  </TabsTrigger>
                )}
                {paymentSettings.pi && (
                  <TabsTrigger value="pi">
                    <Zap className="w-4 h-4 mr-2" />
                    Pi Network
                  </TabsTrigger>
                )}
              </TabsList>

              {paymentSettings.vnpay && (
                <TabsContent value="vnpay" className="space-y-4">
                {!vnpayConfigured && (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      {t('topup.vnpay_not_configured', 'VNPay chưa được cấu hình. Vui lòng liên hệ quản trị viên.')}
                    </AlertDescription>
                  </Alert>
                )}
                
                <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <Settings className="w-4 h-4" />
                    <span>{t('topup.payment_info', 'Thông tin thanh toán')}</span>
                  </div>
                  <ul className="space-y-1 text-muted-foreground ml-6 list-disc">
                    <li>{t('topup.vnpay_info_1', 'Hỗ trợ thẻ ATM nội địa và thẻ quốc tế')}</li>
                    <li>{t('topup.vnpay_info_2', 'Thanh toán an toàn qua cổng VNPay')}</li>
                    <li>{t('topup.vnpay_info_3', 'Credits được cộng tự động sau khi thanh toán thành công')}</li>
                  </ul>
                </div>

                <VNPayPayment
                  packageId={selectedPackage.id}
                  packageName={selectedPackage.name}
                  amountUSD={selectedPackage.price_usd}
                  amountVND={selectedPackage.price_vnd}
                  credits={getTotalCredits(selectedPackage)}
                  onSuccess={() => {
                    toast.success(t('topup.payment_initiated', 'Thanh toán đã được khởi tạo'));
                    fetchTransactions();
                  }}
                />
              </TabsContent>
              )}

              {paymentSettings.vietqr && (
              <TabsContent value="vietqr" className="space-y-4">
                <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <Settings className="w-4 h-4" />
                    <span>{t('topup.payment_info', 'Thông tin thanh toán')}</span>
                  </div>
                  <ul className="space-y-1 text-muted-foreground ml-6 list-disc">
                    <li>{t('topup.vietqr_info_1', 'Quét mã QR bằng app ngân hàng để thanh toán')}</li>
                    <li>{t('topup.vietqr_info_2', 'Chuyển khoản tự động với thông tin đầy đủ')}</li>
                    <li>{t('topup.vietqr_info_3', 'Credits được cộng tự động sau khi hệ thống xác nhận')}</li>
                  </ul>
                </div>

                <VietQRPayment
                  packageId={selectedPackage.id}
                  packageName={selectedPackage.name}
                  amountUSD={selectedPackage.price_usd}
                  amountVND={selectedPackage.price_vnd}
                  credits={getTotalCredits(selectedPackage)}
                  autoCreate={true}
                  onSuccess={() => {
                    toast.success(t('topup.payment_initiated', 'Đã tạo mã thanh toán'));
                    fetchTransactions();
                  }}
                />
              </TabsContent>
              )}

              {paymentSettings.bank && (
              <TabsContent value="bank" className="space-y-4">
                <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <Settings className="w-4 h-4" />
                    <span>{t('topup.payment_info', 'Thông tin thanh toán')}</span>
                  </div>
                  <ul className="space-y-1 text-muted-foreground ml-6 list-disc">
                    <li>{t('topup.bank_info_1', 'Chuyển khoản ngân hàng theo thông tin được cung cấp')}</li>
                    <li>{t('topup.bank_info_2', 'Tải lên ảnh chứng từ sau khi chuyển khoản')}</li>
                    <li>{t('topup.bank_info_3', 'Credits được cộng sau khi admin xác nhận (1-24h)')}</li>
                  </ul>
                </div>

                <CardPayment
                  packageId={selectedPackage.id}
                  packageName={selectedPackage.name}
                  amountUSD={selectedPackage.price_usd}
                  amountVND={selectedPackage.price_vnd}
                  credits={getTotalCredits(selectedPackage)}
                  onSuccess={() => {
                    toast.success(t('topup.payment_submitted', 'Yêu cầu thanh toán đã được gửi'));
                    fetchTransactions();
                  }}
                />
              </TabsContent>
              )}

              {showCrypto && (
              <TabsContent value="crypto" className="space-y-4">
                <Alert className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
                  <AlertDescription className="text-blue-800 dark:text-blue-200">
                    {t('topup.crypto_international_only', 'Chỉ dành cho người dùng quốc tế (ngoài Việt Nam)')}
                  </AlertDescription>
                </Alert>

                <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <Settings className="w-4 h-4" />
                    <span>{t('topup.payment_info', 'Thông tin thanh toán')}</span>
                  </div>
                  <ul className="space-y-1 text-muted-foreground ml-6 list-disc">
                    <li>{t('topup.crypto_info_1', 'Thanh toán bằng Bitcoin, USDT và các loại tiền mã hóa khác')}</li>
                    <li>{t('topup.crypto_info_2', 'Xử lý tự động qua NowPayments')}</li>
                    <li>{t('topup.crypto_info_3', 'Credits được cộng sau khi giao dịch được xác nhận')}</li>
                  </ul>
                </div>

                {selectedPackage && selectedPackage.price_usd >= 10 ? (
                  <CryptoPayment
                    amountUSD={selectedPackage.price_usd}
                    plan={`${selectedPackage.name} (${getTotalCredits(selectedPackage)} credits)`}
                    minUsd={10}
                    paymentUrl={cryptoPaymentUrl}
                    onPaymentUrlChange={setCryptoPaymentUrl}
                  />
                ) : (
                  <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription className="space-y-2">
                      <p className="font-semibold">
                        {t('topup.crypto_min_error', 'Gói đã chọn không đủ điều kiện cho thanh toán Crypto')}
                      </p>
                      <p className="text-sm">
                        {t('topup.crypto_min_requirement', 'Thanh toán Crypto yêu cầu tối thiểu $10 USD. Vui lòng:')}
                      </p>
                      <ul className="text-sm list-disc ml-5 space-y-1">
                        <li>{t('topup.crypto_option_1', 'Chọn gói có giá trị từ $10 trở lên')}</li>
                        <li>{t('topup.crypto_option_2', 'Hoặc sử dụng VNPay/Chuyển khoản cho gói này')}</li>
                      </ul>
                      <p className="text-xs text-muted-foreground mt-2">
                        {t('topup.crypto_debug', `Gói hiện tại: ${selectedPackage?.name || 'N/A'} - Giá: $${selectedPackage?.price_usd || 0}`)}
                      </p>
                    </AlertDescription>
                  </Alert>
                )}
              </TabsContent>
              )}

              {paymentSettings.payos && (
              <TabsContent value="payos" className="space-y-4">
                <div className="bg-muted/50 rounded-lg p-4 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold">
                    <Settings className="w-4 h-4" />
                    <span>{t('topup.payment_info', 'Thông tin thanh toán')}</span>
                  </div>
                  <ul className="space-y-1 text-muted-foreground ml-6 list-disc">
                    <li>{t('topup.payos_info_1', 'Thanh toán qua cổng PayOS')}</li>
                    <li>{t('topup.payos_info_2', 'Hỗ trợ nhiều phương thức: QR, thẻ ngân hàng')}</li>
                    <li>{t('topup.payos_info_3', 'Credits được cộng tự động sau khi thanh toán thành công')}</li>
                  </ul>
                </div>

                <CardPayment
                  packageId={selectedPackage.id}
                  packageName={selectedPackage.name}
                  amountUSD={selectedPackage.price_usd}
                  amountVND={selectedPackage.price_vnd}
                  credits={getTotalCredits(selectedPackage)}
                  onSuccess={() => {
                    toast.success(t('topup.payment_initiated', 'Thanh toán đã được khởi tạo'));
                    fetchTransactions();
                  }}
                />
              </TabsContent>
              )}

              {paymentSettings.pi && (
              <TabsContent value="pi" className="space-y-4">
                <PiPackagePay
                  packageId={selectedPackage.id}
                  packageName={selectedPackage.name}
                  credits={getTotalCredits(selectedPackage)}
                  onPaid={fetchTransactions}
                />
              </TabsContent>
              )}
            </Tabs>
          </CardContent>
        </Card>

        {/* Transaction History */}
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">{t('topup.recent_transactions', 'Các giao dịch gần đây')}</CardTitle>
            <CardDescription>
              {t('topup.transaction_history_desc', 'Theo dõi trạng thái các giao dịch của bạn')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {transactions.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Coins className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>{t('topup.no_transactions', 'Chưa có giao dịch nào')}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      {getStatusIcon(tx.status)}
                      <div>
                        <p className="font-medium">{tx.subscription_plan}</p>
                        <p className="text-sm text-muted-foreground">
                          {tx.payment_method.toUpperCase()} • {new Date(tx.created_at).toLocaleDateString('vi-VN')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">
                        {tx.amount.toLocaleString()} {tx.currency}
                      </p>
                      {tx.credits_added && (
                        <p className="text-sm text-primary">
                          +{tx.credits_added} credits
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
