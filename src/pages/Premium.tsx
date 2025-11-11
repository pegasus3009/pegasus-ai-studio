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
import { Upload, Wallet, Building2, Coins, Check } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/contexts/LanguageContext";
import { PaymentQRCode } from "@/components/PaymentQRCode";
import { PiCoinPayment } from "@/components/PiCoinPayment";
import { CryptoPayment } from "@/components/CryptoPayment";

interface PaymentSettings {
  payment_method: string;
  is_enabled: boolean;
  wallet_address: string | null;
  bank_details: any;
  instructions: string | null;
}

interface PendingTransaction {
  id: string;
  subscription_plan: string;
  payment_method: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  admin_note: string | null;
}

export default function Premium() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { tDynamic, language } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<string>("premium");
  const [transactionProof, setTransactionProof] = useState<File | null>(null);
  const [pendingTransactions, setPendingTransactions] = useState<PendingTransaction[]>([]);

  const plans = {
    premium: { 
      name: tDynamic('premium', 'plan_premium', 'name', 'Premium'), 
      priceUSD: 5,
      priceVND: 125000,
      features: [
        tDynamic('premium', 'feature_unlimited', 'text', 'Unlimited AI processing'),
        tDynamic('premium', 'feature_no_ads', 'text', 'No ads'),
        tDynamic('premium', 'feature_priority', 'text', 'Priority support')
      ] 
    },
    pro: { 
      name: tDynamic('premium', 'plan_pro', 'name', 'Pro'), 
      priceUSD: 25,
      priceVND: 625000,
      features: [
        tDynamic('premium', 'feature_all_premium', 'text', 'All Premium features'),
        tDynamic('premium', 'feature_advanced_ai', 'text', 'Advanced AI models'),
        tDynamic('premium', 'feature_team', 'text', 'Team collaboration'),
        tDynamic('premium', 'feature_api', 'text', 'API access')
      ] 
    }
  };

  const formatPrice = (plan: typeof plans.premium | typeof plans.pro) => {
    if (language === 'vi') {
      return `${plan.priceVND.toLocaleString('vi-VN')}đ`;
    }
    return `$${plan.priceUSD}`;
  };

  const getPriceForTransaction = (plan: typeof plans.premium | typeof plans.pro) => {
    return language === 'vi' ? plan.priceVND : plan.priceUSD;
  };

  useEffect(() => {
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchPaymentSettings();
    fetchPendingTransactions();

    // Check for completed transactions and auto-refresh
    const checkInterval = setInterval(() => {
      checkTransactionStatus();
    }, 10000); // Check every 10 seconds

    return () => clearInterval(checkInterval);
  }, [user, navigate]);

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

  const fetchPendingTransactions = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("user_id", user.id)
      .in("status", ["pending", "completed", "rejected"])
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching transactions:", error);
      return;
    }

    setPendingTransactions(data || []);
  };

  const checkTransactionStatus = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("user_id", user.id)
      .eq("transaction_type", "subscription")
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

      if (completedRecently) {
        toast.success(tDynamic('premium', 'subscription_upgraded', 'text', 'Your subscription has been upgraded successfully!'));
        setTimeout(() => {
          navigate("/");
        }, 2000);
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
    const fileName = `${user!.id}_${Date.now()}.${fileExt}`;
    const { error: uploadError } = await supabase.storage
      .from("payment-proofs")
      .upload(fileName, file);

    if (uploadError) {
      console.error("Error uploading proof:", uploadError);
      toast.error(tDynamic('premium', 'error_upload_proof', 'text', 'Unable to upload proof'));
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from("payment-proofs")
      .getPublicUrl(fileName);

    return publicUrl;
  };

  const handleSubmitPayment = async (paymentMethod: string) => {
    if (!user || !transactionProof) {
      toast.error(tDynamic('premium', 'error_select_proof', 'text', 'Please select a payment proof image'));
      return;
    }

    setLoading(true);
    try {
      const proofUrl = await uploadProof(transactionProof);
      if (!proofUrl) {
        setLoading(false);
        return;
      }

      const selectedPlanData = plans[selectedPlan as keyof typeof plans];
      const { error } = await supabase
        .from("payment_transactions")
        .insert({
          user_id: user.id,
          subscription_plan: selectedPlan,
          payment_method: paymentMethod,
          transaction_type: 'subscription',
          amount: getPriceForTransaction(selectedPlanData),
          currency: language === 'vi' ? 'VND' : 'USD',
          transaction_proof: proofUrl,
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours
        });

      if (error) throw error;

      toast.success(tDynamic('premium', 'success_payment', 'text', 'Payment request submitted! We will confirm within 24 hours.'));
      setTransactionProof(null);
      fetchPendingTransactions();
    } catch (error) {
      console.error("Error submitting payment:", error);
      toast.error(tDynamic('premium', 'error_general', 'text', 'An error occurred, please try again'));
    } finally {
      setLoading(false);
    }
  };

  const getPaymentMethodIcon = (method: string) => {
    switch (method) {
      case "crypto": return <Wallet className="h-5 w-5" />;
      case "pi_coin": return <Coins className="h-5 w-5" />;
      case "bank_transfer": return <Building2 className="h-5 w-5" />;
      default: return null;
    }
  };

  const getPaymentMethodName = (method: string) => {
    switch (method) {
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
        <h1 className="text-4xl font-bold mb-8 text-center">{tDynamic('premium', 'page_title', 'text', 'Upgrade to Premium')}</h1>

        {/* Plan Selection */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {Object.entries(plans).map(([key, plan]) => (
            <Card
              key={key}
              className={`p-6 cursor-pointer transition-all ${
                selectedPlan === key ? "ring-2 ring-primary" : ""
              }`}
              onClick={() => setSelectedPlan(key)}
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="text-2xl font-bold">{plan.name}</h3>
                  <p className="text-3xl font-bold text-primary mt-2">{formatPrice(plan)}<span className="text-sm text-muted-foreground">{tDynamic('premium', 'per_month', 'text', '/month')}</span></p>
                </div>
                {selectedPlan === key && (
                  <div className="bg-primary text-primary-foreground rounded-full p-1">
                    <Check className="h-5 w-5" />
                  </div>
                )}
              </div>
              <ul className="space-y-2">
                {plan.features.map((feature, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-primary" />
                    <span className="text-sm">{feature}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>

        {/* Payment Methods */}
        <Card className="p-6 mb-8">
          <h2 className="text-2xl font-bold mb-6">{tDynamic('premium', 'select_payment_method', 'text', 'Select payment method')}</h2>
          
          {/* Auto-verification notice */}
          <div className="mb-6 p-4 bg-primary/10 border border-primary/20 rounded-lg">
            <p className="text-sm">
              <span className="font-semibold">✓</span> {tDynamic('premium', 'auto_verify_notice', 'text', 'Bank transfer payments are automatically verified. Your subscription will be activated immediately after confirmation.')}
            </p>
          </div>

          <Tabs defaultValue={paymentSettings[0]?.payment_method || "crypto"}>
            <TabsList className="grid w-full grid-cols-3 mb-6">
              {paymentSettings.map((setting) => (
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
                  <div className="bg-muted p-4 rounded-lg">
                    <p className="text-sm mb-4">{setting.instructions}</p>
                    
                    {/* QR Code for Bank Transfer and Momo */}
                    {(setting.payment_method === 'bank_transfer' || setting.payment_method === 'momo') && selectedPlan && (
                      <PaymentQRCode
                        paymentMethod={setting.payment_method}
                        amount={getPriceForTransaction(plans[selectedPlan as keyof typeof plans])}
                        currency={language === 'vi' ? 'VND' : 'USD'}
                        bankDetails={setting.bank_details}
                        walletAddress={setting.wallet_address}
                      />
                    )}

                    {/* Pi Coin Payment */}
                    {setting.payment_method === 'pi_coin' && selectedPlan && (
                      <PiCoinPayment
                        amountUSD={plans[selectedPlan as keyof typeof plans].priceUSD}
                        walletAddress={setting.wallet_address}
                      />
                    )}

                    {/* Crypto Payment with Instant Gateway */}
                    {setting.payment_method === 'crypto' && selectedPlan && (
                      <CryptoPayment
                        amountUSD={plans[selectedPlan as keyof typeof plans].priceUSD}
                        walletAddress={setting.wallet_address}
                        plan={selectedPlan}
                      />
                    )}

                    {/* Other payment methods - show wallet address if available */}
                    {setting.wallet_address && 
                     setting.payment_method !== 'momo' && 
                     setting.payment_method !== 'bank_transfer' && 
                     setting.payment_method !== 'pi_coin' && 
                     setting.payment_method !== 'crypto' && (
                      <div className="space-y-2">
                        <Label>{tDynamic('premium', 'wallet_address', 'text', 'Wallet Address / Username')}</Label>
                        <div className="flex items-center gap-2">
                          <Input value={setting.wallet_address} readOnly />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              navigator.clipboard.writeText(setting.wallet_address!);
                              toast.success(tDynamic('premium', 'copied', 'text', 'Copied!'));
                            }}
                          >
                            Copy
                          </Button>
                        </div>
                      </div>
                    )}

                    {setting.bank_details && setting.payment_method !== 'bank_transfer' && (
                      <div className="space-y-2 mt-4">
                        {setting.bank_details.bank_name && (
                          <div>
                            <Label className="text-xs">{tDynamic('premium', 'bank_name', 'text', 'Bank')}</Label>
                            <p className="font-mono">{setting.bank_details.bank_name}</p>
                          </div>
                        )}
                        {setting.bank_details.account_number && (
                          <div>
                            <Label className="text-xs">{tDynamic('premium', 'account_number', 'text', 'Account Number')}</Label>
                            <p className="font-mono">{setting.bank_details.account_number}</p>
                          </div>
                        )}
                        {setting.bank_details.account_name && (
                          <div>
                            <Label className="text-xs">{tDynamic('premium', 'account_name', 'text', 'Account Name')}</Label>
                            <p className="font-mono">{setting.bank_details.account_name}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="proof">{tDynamic('premium', 'upload_proof', 'text', 'Upload payment proof image')}</Label>
                    <Input
                      id="proof"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                  </div>

                  <Button
                    onClick={() => handleSubmitPayment(setting.payment_method)}
                    disabled={loading || !transactionProof}
                    className="w-full"
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    {loading ? tDynamic('premium', 'processing', 'text', 'Processing...') : tDynamic('premium', 'submit_payment', 'text', 'Submit payment request')}
                  </Button>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </Card>

        {/* Transaction History */}
        {pendingTransactions.length > 0 && (
          <Card className="p-6">
            <h2 className="text-2xl font-bold mb-4">{tDynamic('premium', 'transaction_history', 'text', 'Transaction History')}</h2>
            <div className="space-y-4">
              {pendingTransactions.map((transaction) => (
                <div key={transaction.id} className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div className="flex items-center gap-4">
                    {getPaymentMethodIcon(transaction.payment_method)}
                    <div>
                      <p className="font-semibold">{plans[transaction.subscription_plan as keyof typeof plans]?.name || transaction.subscription_plan}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(transaction.created_at).toLocaleDateString(language === 'vi' ? "vi-VN" : "en-US")}
                      </p>
                      {transaction.admin_note && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {tDynamic('premium', 'note', 'text', 'Note')}: {transaction.admin_note}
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
                      {transaction.status === "pending" && tDynamic('premium', 'status_pending', 'text', 'Pending')}
                      {transaction.status === "completed" && tDynamic('premium', 'status_completed', 'text', 'Approved')}
                      {transaction.status === "rejected" && tDynamic('premium', 'status_rejected', 'text', 'Rejected')}
                      {transaction.status === "expired" && tDynamic('premium', 'status_expired', 'text', 'Expired')}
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
