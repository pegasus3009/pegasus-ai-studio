import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useCredits } from "@/hooks/useCredits";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Check, Coins, Zap, Upload } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PaymentQRCode } from "@/components/PaymentQRCode";
import { CryptoPayment } from "@/components/CryptoPayment";
import { PiCoinPayment } from "@/components/PiCoinPayment";
import { CardPayment } from "@/components/CardPayment";
import { VNPayPayment } from "@/components/VNPayPayment";
import { useLanguage } from "@/contexts/LanguageContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

interface PaymentSettings {
  payment_method: string;
  is_enabled: boolean;
  wallet_address: string | null;
  bank_details: any;
  instructions: string | null;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  display_name: string;
  price_usd: number;
  price_vnd: number;
  daily_credits: number;
  features: string[];
  is_active: boolean;
  display_order: number;
}

const Premium = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { credits } = useCredits();
  const { isAdmin } = useAdminCheck();
  const { t } = useLanguage();
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([]);
  const [currentSubscription, setCurrentSubscription] = useState<string | null>(null);
  const [selectedPackage, setSelectedPackage] = useState<CreditPackage | null>(null);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings[]>([]);
  const [loading, setLoading] = useState(false);
  const [isVietnamIP, setIsVietnamIP] = useState(false);
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState("bank_transfer");
const [payosPaymentUrl, setPayosPaymentUrl] = useState<string | null>(null);
const [currentTransactionId, setCurrentTransactionId] = useState<string | null>(null);
const [minCryptoUSD, setMinCryptoUSD] = useState<number | null>(null);
const [activeTab, setActiveTab] = useState<'subscription' | 'credits'>('subscription');

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
detectIPLocation();
fetchCreditPackages();
fetchPaymentSettings();
fetchSubscriptionPlans();
fetchCurrentSubscription();
}, [user, navigate]);

// Fetch dynamic crypto minimum
useEffect(() => {
  const getMin = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('get-crypto-min');
      if (!error && data?.min_amount) setMinCryptoUSD(Number(data.min_amount));
    } catch (e) {
      console.warn('Failed to fetch crypto min, defaulting to 20', e);
      setMinCryptoUSD(20);
    }
  };
  getMin();
}, []);

  // Auto-check payment status for popup auto-close
  useEffect(() => {
    if (!currentTransactionId) return;

    const checkPaymentStatus = async () => {
      const { data } = await supabase
        .from('payment_transactions')
        .select('status')
        .eq('id', currentTransactionId)
        .single();

      if (data?.status === 'completed') {
        toast.success(t('premium.payment_success', '✅ Thanh toán thành công!'));
        setCurrentTransactionId(null);
        setPayosPaymentUrl(null);
        setSelectedPackage(null);
        navigate('/credits-dashboard');
      }
    };

    const interval = setInterval(checkPaymentStatus, 3000);
    return () => clearInterval(interval);
  }, [currentTransactionId, t, navigate]);

  const detectIPLocation = async () => {
    try {
      // Try API first
      const response = await fetch('https://ipapi.co/json/', {
        signal: AbortSignal.timeout(3000)
      });
      
      if (response.ok) {
        const data = await response.json();
        const isVN = data.country_code === 'VN';
        setIsVietnamIP(isVN);
        setDefaultPaymentMethod(isVN ? 'bank_transfer' : 'card');
        return;
      }
    } catch (error) {
      console.log('IP detection failed, using timezone fallback');
    }

    // Fallback to timezone
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const isVN = timezone.includes('Asia/Ho_Chi_Minh') || timezone.includes('Asia/Saigon');
      setIsVietnamIP(isVN);
      setDefaultPaymentMethod(isVN ? 'bank_transfer' : 'card');
    } catch (error) {
      console.error('Error detecting location:', error);
      setDefaultPaymentMethod('card');
    }
  };

  const fetchCreditPackages = async () => {
    const { data, error } = await supabase
      .from('credit_packages')
      .select('*')
      .eq('is_active', true)
      .order('display_order');

    if (error) {
      console.error('Error fetching credit packages:', error);
      toast.error(t('premium.error_loading_packages', 'Không thể tải gói credit'));
    } else {
      setPackages(data || []);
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

  const fetchSubscriptionPlans = async () => {
    const { data, error } = await supabase
      .from('subscription_plans')
      .select('*')
      .eq('is_active', true)
      .order('display_order');

    if (error) {
      console.error('Error fetching subscription plans:', error);
      toast.error('Không thể tải gói đăng ký');
    } else {
      const formattedPlans = (data || []).map(plan => ({
        ...plan,
        features: Array.isArray(plan.features) ? plan.features as string[] : []
      }));
      setSubscriptionPlans(formattedPlans as SubscriptionPlan[]);
    }
  };

  const fetchCurrentSubscription = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('subscriptions')
      .select('plan, status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data && data.status === 'active') {
      setCurrentSubscription(data.plan);
    }
  };


  const handleCreateTransaction = async (pkg: CreditPackage) => {
    setLoading(true);
    try {
      // Create transaction
      const { data: newTransaction, error: insertError } = await supabase
        .from('payment_transactions')
        .insert({
          user_id: user?.id,
          subscription_plan: pkg.name,
          amount: pkg.price_vnd,
          currency: 'VND',
          status: 'pending',
          payment_method: 'bank_transfer',
          transaction_type: 'credit_purchase',
          transaction_proof: null,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      setCurrentTransactionId(newTransaction.id);
      toast.success(t('premium.transaction_created', '✅ Giao dịch đã được tạo!'));
      setLoading(false);
    } catch (error: any) {
      console.error('Error creating transaction:', error);
      toast.error(t('premium.error_creating_transaction', 'Không thể tạo giao dịch'));
      setLoading(false);
    }
  };

  const handleSubmitPayment = async () => {
    if (!currentTransactionId) {
      toast.error(t('premium.no_transaction', 'Không tìm thấy giao dịch'));
      return;
    }

    // Redirect to payment status page
    navigate(`/payment-status?id=${currentTransactionId}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20">
      <Header />
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Coins className="w-10 h-10 text-primary" />
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
              {t('premium.title', 'Mua Credits')}
            </h1>
          </div>
          <p className="text-muted-foreground text-lg mb-2">
            {t('premium.subtitle', '🧋 Tiết kiệm 1 ly trà sữa có thể tạo 20 ảnh')}
          </p>
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Zap className="w-4 h-4 text-yellow-500" />
            <span>{t('premium.current_balance', 'Số dư hiện tại')}: <strong className="text-primary">{credits.available_credits} credits</strong></span>
          </div>
        </div>

        <Tabs defaultValue={defaultPaymentMethod === 'bank_transfer' ? 'qr_code' : 'card'} className="w-full">
          <TabsList className={`grid w-full max-w-md mx-auto mb-8 bg-muted p-1 ${(isVietnamIP || isAdmin) ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <TabsTrigger 
              value="card"
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all"
            >
              💳 {t('premium.card_payment', 'Thanh toán thẻ')}
            </TabsTrigger>
            {(isVietnamIP || isAdmin) && (
              <TabsTrigger 
                value="qr_code"
                className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all"
              >
                🏦 {t('premium.qr_payment', 'QR VN')} {isAdmin && !isVietnamIP && <span className="text-xs opacity-70">(Admin)</span>}
              </TabsTrigger>
            )}
            <TabsTrigger 
              value="crypto"
              className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all"
            >
              ₿ {t('premium.crypto', 'Crypto')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="card">
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {packages.map((pkg) => (
                <Card 
                  key={pkg.id}
                  className={`relative transition-all hover:scale-105 ${
                    pkg.is_popular ? 'border-primary shadow-lg shadow-primary/20' : ''
                  }`}
                >
                  {pkg.is_popular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                      <span className="bg-gradient-to-r from-primary to-purple-600 text-white px-4 py-1 rounded-full text-sm font-semibold">
                        {t('premium.most_popular', 'Phổ Biến Nhất')}
                      </span>
                    </div>
                  )}
                  {pkg.bonus_percentage > 0 && (
                    <div className="absolute -top-3 -right-3">
                      <div className="bg-yellow-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                        +{pkg.bonus_percentage}%
                      </div>
                    </div>
                  )}
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-2xl">
                      <Coins className="w-6 h-6 text-primary" />
                      {pkg.credits}
                    </CardTitle>
                    <CardDescription className="text-lg font-semibold">
                      {pkg.price_vnd.toLocaleString('vi-VN')}đ
                    </CardDescription>
                    <p className="text-xs text-muted-foreground">
                      ~${pkg.price_usd.toFixed(1)} • {(pkg.price_vnd / pkg.credits).toLocaleString('vi-VN')}đ/ảnh
                    </p>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      className="w-full" 
                      variant={pkg.is_popular ? "default" : "outline"}
                      onClick={() => setSelectedPackage(pkg)}
                      disabled={loading && selectedPackage?.id === pkg.id}
                    >
                      {loading && selectedPackage?.id === pkg.id ? t('premium.processing', 'Đang xử lý...') : t('premium.select_package', 'Chọn Gói')}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            {selectedPackage && (
              <Card className="max-w-md mx-auto">
                <VNPayPayment
                  packageId={selectedPackage.id}
                  packageName={selectedPackage.name}
                  amountUSD={Number(selectedPackage.price_usd)}
                  amountVND={Number(selectedPackage.price_vnd)}
                  credits={selectedPackage.credits}
                  onSuccess={(transactionId) => {
                    setCurrentTransactionId(transactionId);
                  }}
                />
              </Card>
            )}
          </TabsContent>

          {(isVietnamIP || isAdmin) && (
            <TabsContent value="qr_code">
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {packages.map((pkg) => (
                <Card 
                  key={pkg.id}
                  className={`relative transition-all hover:scale-105 ${
                    pkg.is_popular ? 'border-primary shadow-lg shadow-primary/20' : ''
                  }`}
                >
                  {pkg.is_popular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                      <span className="bg-gradient-to-r from-primary to-purple-600 text-white px-4 py-1 rounded-full text-sm font-semibold">
                        {t('premium.most_popular', 'Phổ Biến Nhất')}
                      </span>
                    </div>
                  )}
                  {pkg.bonus_percentage > 0 && (
                    <div className="absolute -top-3 -right-3">
                      <div className="bg-yellow-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                        +{pkg.bonus_percentage}%
                      </div>
                    </div>
                  )}
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-2xl">
                      <Coins className="w-6 h-6 text-primary" />
                      {pkg.credits}
                    </CardTitle>
                    <CardDescription className="text-lg font-semibold">
                      {pkg.price_vnd.toLocaleString('vi-VN')}đ
                    </CardDescription>
                    <p className="text-xs text-muted-foreground">
                      ~${pkg.price_usd.toFixed(1)} • {(pkg.price_vnd / pkg.credits).toLocaleString('vi-VN')}đ/ảnh
                    </p>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      className="w-full" 
                      variant={pkg.is_popular ? "default" : "outline"}
                      onClick={() => {
                        setSelectedPackage(pkg);
                        setPayosPaymentUrl(null);
                        setCurrentTransactionId(null);
                        handleCreateTransaction(pkg);
                      }}
                      disabled={loading && selectedPackage?.id === pkg.id}
                    >
                      {loading && selectedPackage?.id === pkg.id ? t('premium.processing', 'Đang xử lý...') : t('premium.select_package', 'Chọn Gói')}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
            </TabsContent>
          )}

          <TabsContent value="crypto">
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {packages
                .filter((pkg) => Number(pkg.price_usd) >= (minCryptoUSD ?? 10))
                .map((pkg) => (
                <Card 
                  key={pkg.id}
                  className={`relative transition-all hover:scale-105 ${
                    pkg.is_popular ? 'border-primary shadow-lg shadow-primary/20' : ''
                  } ${selectedPackage?.id === pkg.id ? 'ring-2 ring-primary' : ''}`}
                >
                  {pkg.is_popular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                      <span className="bg-gradient-to-r from-primary to-purple-600 text-white px-4 py-1 rounded-full text-sm font-semibold">
                        {t('premium.most_popular', 'Phổ Biến Nhất')}
                      </span>
                    </div>
                  )}
                  {pkg.bonus_percentage > 0 && (
                    <div className="absolute -top-3 -right-3">
                      <div className="bg-yellow-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                        +{pkg.bonus_percentage}%
                      </div>
                    </div>
                  )}
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-2xl">
                      <Coins className="w-6 h-6 text-primary" />
                      {pkg.credits}
                    </CardTitle>
                    <CardDescription className="text-lg font-semibold">
                      ${Number(pkg.price_usd).toFixed(2)}
                    </CardDescription>
                    <p className="text-xs text-muted-foreground">
                      {pkg.price_vnd.toLocaleString('vi-VN')}đ • ${(Number(pkg.price_usd) / pkg.credits).toFixed(3)}/ảnh
                    </p>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      className="w-full" 
                      variant={pkg.is_popular ? "default" : "outline"}
                      onClick={() => setSelectedPackage(pkg)}
                    >
                      {t('premium.select_package', 'Chọn Gói')}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            {selectedPackage && (
              <Card className="p-6">
                <CardHeader>
                  <CardTitle>{t('premium.payment_title', 'Thanh Toán')} - {selectedPackage.name} ({selectedPackage.credits} credits)</CardTitle>
                  <CardDescription>{t('premium.crypto_payment_desc', 'Thanh toán bằng cryptocurrency')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {paymentSettings.find(p => p.payment_method === 'crypto')?.is_enabled ? (
<CryptoPayment 
  amountUSD={Number(selectedPackage.price_usd)}
  walletAddress={paymentSettings.find(p => p.payment_method === 'crypto')?.wallet_address}
  plan={selectedPackage.name}
  minUsd={minCryptoUSD ?? 10}
/>
                  ) : (
                    <p className="text-center text-muted-foreground">{t('premium.crypto_unavailable', 'Thanh toán Crypto chưa khả dụng')}</p>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* VietQR Payment Dialog */}
        {currentTransactionId && selectedPackage && (() => {
          const bankTransferSettings = paymentSettings.find(p => p.payment_method === 'bank_transfer');
          
          if (!bankTransferSettings?.bank_details?.bank_bin || !bankTransferSettings?.bank_details?.account_number) {
            return (
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                <Card className="w-full max-w-md relative">
                  <button 
                    onClick={() => {
                      setCurrentTransactionId(null);
                      setPayosPaymentUrl(null);
                      setSelectedPackage(null);
                    }}
                    className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
                  >
                    ✕
                  </button>
                  <CardHeader>
                    <CardTitle>{t('premium.payment_error', 'Lỗi thanh toán')}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-center text-muted-foreground mb-4">
                      {t('premium.no_bank_config', 'Chưa cấu hình thông tin ngân hàng. Vui lòng liên hệ admin để được hỗ trợ.')}
                    </p>
                    <Button
                      onClick={() => {
                        setCurrentTransactionId(null);
                        setPayosPaymentUrl(null);
                        setSelectedPackage(null);
                      }}
                      className="w-full"
                      variant="outline"
                    >
                      {t('premium.close', 'Đóng')}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            );
          }
          
          return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
              <Card className="w-full max-w-md relative">
                <button 
                  onClick={() => {
                    setCurrentTransactionId(null);
                    setPayosPaymentUrl(null);
                    setSelectedPackage(null);
                  }}
                  className="absolute top-4 right-4 text-muted-foreground hover:text-foreground"
                >
                  ✕
                </button>
                <CardHeader>
                  <CardTitle>{t('premium.scan_to_pay', 'Quét mã để thanh toán')}</CardTitle>
                  <CardDescription>{selectedPackage.name} - {selectedPackage.price_vnd.toLocaleString('vi-VN')}đ</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-primary/10 border border-primary/20 rounded-lg p-4">
                    <p className="text-sm font-semibold text-primary text-center">
                      💳 {t('premium.bank_transfer', 'Chuyển khoản ngân hàng')}
                    </p>
                    <p className="text-xs text-muted-foreground text-center mt-2">
                      {t('premium.vietqr_note', 'Quét mã VietQR bằng app ngân hàng để thanh toán nhanh chóng và bảo mật.')}
                    </p>
                  </div>
                  
                  <PaymentQRCode 
                    amount={selectedPackage.price_vnd}
                    paymentMethod="bank_transfer"
                    currency="VND"
                    transactionId={currentTransactionId}
                    bankDetails={bankTransferSettings.bank_details}
                  />
                
                  <div className="space-y-2">
                    <Button
                      onClick={handleSubmitPayment}
                      className="w-full"
                      variant="default"
                    >
                      <Check className="mr-2 h-4 w-4" />
                      {t('premium.check_payment', 'Kiểm tra thanh toán')}
                    </Button>
                    <p className="text-xs text-center text-muted-foreground">
                      {t('premium.after_payment_note', '💡 Sau khi thanh toán xong, hệ thống sẽ tự động xác minh và cộng credits trong vài giây.')}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

export default Premium;
