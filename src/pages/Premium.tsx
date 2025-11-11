import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useCredits } from "@/hooks/useCredits";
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

const Premium = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { credits } = useCredits();
  const { t } = useLanguage();
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [selectedPackage, setSelectedPackage] = useState<CreditPackage | null>(null);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings[]>([]);
  const [loading, setLoading] = useState(false);
  const [isVietnamIP, setIsVietnamIP] = useState(false);
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState("bank_transfer");
  const [payosPaymentUrl, setPayosPaymentUrl] = useState<string | null>(null);
  const [currentTransactionId, setCurrentTransactionId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    detectIPLocation();
    fetchCreditPackages();
    fetchPaymentSettings();
  }, [user, navigate]);

  const detectIPLocation = async () => {
    try {
      // Use timezone as fallback for IP detection to avoid rate limits
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const isVN = timezone.includes('Asia/Ho_Chi_Minh') || timezone.includes('Asia/Saigon');
      setIsVietnamIP(isVN);
      setDefaultPaymentMethod(isVN ? 'bank_transfer' : 'crypto');
    } catch (error) {
      console.error('Error detecting location:', error);
      // Default to bank_transfer for Vietnamese users
      setDefaultPaymentMethod('bank_transfer');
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


  const handleGeneratePayOSLink = async (pkg: CreditPackage) => {
    setLoading(true);
    try {
      // Create transaction first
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

      // Generate PayOS payment link
      const { data: payosData, error: payosError } = await supabase.functions.invoke(
        'create-payos-payment',
        {
          body: {
            transactionId: newTransaction.id,
            amount: pkg.price_vnd,
            packageName: pkg.name,
          },
        }
      );

      if (payosError) {
        console.error('PayOS invocation error:', payosError);
        toast.error(t('premium.payos_error', 'Không thể kết nối đến PayOS'));
        setLoading(false);
        return;
      }

      // Check if we should use static QR (PayOS gateway unavailable)
      if (payosData?.useStaticQR) {
        console.log('Using static QR code fallback');
        toast.info(t('premium.using_static_qr', '📱 Sử dụng mã QR tĩnh để thanh toán'));
        setPayosPaymentUrl(null); // This will make PaymentQRCode use static payos_link
      } else if (payosData?.paymentUrl) {
        setPayosPaymentUrl(payosData.paymentUrl);
        toast.success(t('premium.link_generated', '✅ Link thanh toán đã được tạo!'));
      } else {
        toast.info(t('premium.using_static_qr', '📱 Sử dụng mã QR tĩnh để thanh toán'));
        setPayosPaymentUrl(null);
      }

      setLoading(false);
    } catch (error: any) {
      console.error('Error generating PayOS link:', error);
      toast.error(t('premium.payment_error', 'Có lỗi xảy ra: ') + error.message);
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

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {packages.map((pkg) => (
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
                    handleGeneratePayOSLink(pkg);
                  }}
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
              <CardDescription>{t('premium.select_payment_method', 'Chọn phương thức thanh toán phù hợp')}</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue={defaultPaymentMethod} key={defaultPaymentMethod}>
                <TabsList className="grid w-full grid-cols-3 mb-6 bg-muted p-1">
                  {paymentSettings.map((setting) => (
                    <TabsTrigger 
                      key={setting.payment_method} 
                      value={setting.payment_method}
                      className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg transition-all"
                    >
                      {setting.payment_method === 'bank_transfer' && `🏦 ${t('premium.bank_vn', 'Ngân hàng VN')}`}
                      {setting.payment_method === 'crypto' && `₿ ${t('premium.crypto', 'Crypto')}`}
                      {setting.payment_method === 'picoin' && `🥧 ${t('premium.picoin', 'Pi Coin')}`}
                    </TabsTrigger>
                  ))}
                </TabsList>

                {paymentSettings.find(p => p.payment_method === 'bank_transfer')?.is_enabled && (
                  <TabsContent value="bank_transfer" className="space-y-4">
                    <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-4">
                      <p className="text-sm font-semibold text-primary">
                        💳 {t('premium.payos_title', 'Thanh toán qua PayOS')}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {t('premium.payos_note', 'Quét mã QR PayOS bằng app ngân hàng để thanh toán nhanh chóng và bảo mật.')}
                      </p>
                    </div>
                    
                    {currentTransactionId && (() => {
                      const bankTransferSettings = paymentSettings.find(p => p.payment_method === 'bank_transfer');
                      const staticLinkKey = `payos_link_${selectedPackage.price_vnd}`;
                      const staticLink = bankTransferSettings?.bank_details?.[staticLinkKey];
                      
                      return (payosPaymentUrl || staticLink) ? (
                        <>
                          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 mb-4">
                            <p className="text-sm font-semibold text-green-600 dark:text-green-400 text-center">
                              ✅ {t('premium.qr_ready', 'Mã QR PayOS đã sẵn sàng!')}
                            </p>
                            <p className="text-xs text-muted-foreground text-center mt-1">
                              {t('premium.scan_qr', 'Vui lòng quét mã QR bên dưới để thanh toán')}
                            </p>
                          </div>
                          
                          <PaymentQRCode 
                            amount={selectedPackage.price_vnd}
                            paymentMethod="bank_transfer"
                            currency="VND"
                            bankDetails={{
                              ...bankTransferSettings?.bank_details,
                              payos_payment_url: payosPaymentUrl || staticLink
                            }}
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
                        </>
                      ) : null;
                    })()}
                    
                    {!currentTransactionId && (
                        <div className="text-center py-8">
                          <div className="mb-4">
                            {loading ? (
                              <div className="flex flex-col items-center gap-3">
                                <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                                <p className="text-sm text-muted-foreground">
                                  {t('premium.creating_payment', 'Đang tạo link thanh toán PayOS...')}
                                </p>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground">
                                {t('premium.select_package_first', 'Vui lòng chọn gói credits bên trên để bắt đầu')}
                              </p>
                            )}
                          </div>
                        </div>
                    )}
                  </TabsContent>
                )}

                {paymentSettings.find(p => p.payment_method === 'crypto')?.is_enabled && (
                  <TabsContent value="crypto">
                    <CryptoPayment 
                      amountUSD={selectedPackage.price_usd}
                      walletAddress={paymentSettings.find(p => p.payment_method === 'crypto')?.wallet_address}
                      plan={selectedPackage.name}
                    />
                  </TabsContent>
                )}

                {paymentSettings.find(p => p.payment_method === 'picoin')?.is_enabled && (
                  <TabsContent value="picoin">
                    <PiCoinPayment 
                      amountUSD={selectedPackage.price_usd}
                      walletAddress={paymentSettings.find(p => p.payment_method === 'picoin')?.wallet_address}
                    />
                  </TabsContent>
                )}
              </Tabs>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Premium;
