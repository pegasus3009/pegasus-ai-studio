import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Copy, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { FunctionsHttpError } from '@supabase/supabase-js';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CryptoPaymentProps {
  amountUSD: number;
  walletAddress?: string;
  plan: string;
}

const CRYPTO_OPTIONS = [
  { id: 'BTC', name: 'Bitcoin (BTC)', network: 'Bitcoin' },
  { id: 'ETH', name: 'Ethereum (ETH)', network: 'ERC20' },
  { id: 'USDT', name: 'USDT', network: 'TRC20/ERC20' },
  { id: 'BNB', name: 'Binance Coin (BNB)', network: 'BSC' },
];

export const CryptoPayment = ({ amountUSD, walletAddress, plan }: CryptoPaymentProps) => {
  const { t } = useLanguage();
  const [selectedCrypto, setSelectedCrypto] = useState<string>('USDT');
  const [loading, setLoading] = useState(false);

  // NOWPayments minimum varies; enforce $10 to avoid API rejections
  const meetsMinimum = amountUSD >= 10;

  const handleCopyAddress = () => {
    if (walletAddress) {
      navigator.clipboard.writeText(walletAddress);
      toast.success(t('crypto.address_copied', 'Đã copy địa chỉ ví!'));
    }
  };

  const handleOpenNowPayments = async () => {
    try {
      setLoading(true);
      
      // Refresh session to ensure we have a valid token
      const { data: { session }, error: sessionError } = await supabase.auth.refreshSession();
      
      if (sessionError || !session) {
        console.error('Session error:', sessionError);
        toast.error(t('crypto.session_expired', 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'));
        // Redirect to auth page
        window.location.href = '/auth';
        return;
      }

      console.log('Session valid, creating payment...');
      toast.info(t('crypto.creating_payment', 'Đang tạo thanh toán...'));

      const { data, error } = await supabase.functions.invoke('create-crypto-payment', {
        body: {
          plan,
          amountUSD,
        }
      });

      if (error) {
        console.error('Edge function error:', error);
        
        // Extract error message from FunctionsHttpError
        let errorMessage = 'Payment creation failed';
        if (error instanceof FunctionsHttpError) {
          try {
            const errorData = await error.context.json();
            errorMessage = errorData.error || errorMessage;
          } catch (e) {
            console.error('Failed to parse error context:', e);
          }
        }
        
        throw new Error(errorMessage);
      }

      if (data?.payment_url) {
        const url = data.payment_url as string;
        console.log('Redirecting to:', url);
        toast.success(t('crypto.redirecting', 'Chuyển đến trang thanh toán...'));
        
        // Primary redirect
        setTimeout(() => {
          try {
            window.location.assign(url);
          } catch (e) {
            console.error('assign failed, fallback to open:', e);
            window.open(url, '_blank', 'noopener');
          }
        }, 300);
        
        // Fallback: open new tab if still on the same page after 1.2s
        setTimeout(() => {
          try {
            window.open(url, '_blank', 'noopener');
          } catch (e) {
            console.error('fallback open failed:', e);
          }
        }, 1200);
      } else {
        console.error('No payment URL in response:', data);
        throw new Error('No payment URL received');
      }
    } catch (error: any) {
      console.error('Payment error:', error);
      toast.error(t('crypto.payment_error', 'Lỗi tạo thanh toán: ') + (error.message || t('crypto.try_again', 'Vui lòng thử lại')));
    } finally {
      setLoading(false);
    }
  };

  if (!walletAddress) return null;

  const selectedCryptoInfo = CRYPTO_OPTIONS.find(c => c.id === selectedCrypto);

  return (
    <Card className="p-4 bg-background border-2">
      <div className="space-y-4">
        <div className="text-center">
          <h3 className="font-semibold mb-2">{t('crypto.title', 'Thanh toán bằng Cryptocurrency')}</h3>
          <p className="text-xs text-muted-foreground">
            {t('crypto.instant_payment', 'Thanh toán tức thời qua cổng thanh toán an toàn')}
          </p>
        </div>

        {/* Instant Payment Gateway Option */}
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-4 rounded-lg border border-primary/20">
          {!meetsMinimum && (
            <Alert className="mb-4">
              <AlertDescription className="text-sm">
                <strong>Minimum $10 USD required</strong> - Crypto payments require at least $10 USD.
                Please choose a larger package or use another payment method.
              </AlertDescription>
            </Alert>
          )}
          
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="font-semibold text-sm">{t('crypto.instant_payment_title', 'Thanh toán tức thời')}</p>
              <p className="text-xs text-muted-foreground">{t('crypto.instant_confirmation', 'Xác nhận ngay lập tức')}</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-primary">${amountUSD}</p>
            </div>
          </div>
          
          <Button 
            onClick={handleOpenNowPayments}
            className="w-full"
            size="lg"
            disabled={loading || !meetsMinimum}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {t('crypto.processing', 'Đang xử lý...')}
              </>
            ) : (
              <>
                <ExternalLink className="h-4 w-4 mr-2" />
                {t('crypto.pay_now', 'Thanh toán ngay với Crypto')}
              </>
            )}
          </Button>
          
          <p className="text-xs text-muted-foreground text-center mt-2">
            {t('crypto.supported_coins', 'Hỗ trợ: BTC, ETH, USDT, BNB và 150+ loại coin khác')}
          </p>
        </div>

        {/* Manual Payment Option */}
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">
              {t('crypto.or_manual', 'Hoặc chuyển thủ công')}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <Label>{t('crypto.select_crypto', 'Chọn loại Crypto')}</Label>
            <Select value={selectedCrypto} onValueChange={setSelectedCrypto}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CRYPTO_OPTIONS.map((crypto) => (
                  <SelectItem key={crypto.id} value={crypto.id}>
                    {crypto.name} ({crypto.network})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="bg-muted p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">{t('crypto.amount', 'Số tiền')}:</span>
              <span className="font-bold">${amountUSD}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Network:</span>
              <span className="text-sm font-medium">{selectedCryptoInfo?.network}</span>
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t('crypto.wallet_address', 'Địa chỉ ví')} {selectedCrypto}</Label>
            <div className="flex items-center gap-2">
              <Input value={walletAddress} readOnly className="font-mono text-xs" />
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopyAddress}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
            <p className="text-xs text-blue-700 dark:text-blue-400">
              💡 <strong>{t('crypto.note', 'Lưu ý')}:</strong> {t('crypto.manual_note', `Vui lòng chuyển đúng network và số tiền tương đương $${amountUSD} USD. Sau khi chuyển, chụp ảnh giao dịch (Transaction Hash) và upload bên dưới.`)}
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
};
