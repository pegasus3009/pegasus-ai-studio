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
import { QRCodeSVG } from 'qrcode.react';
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
  minUsd?: number;
  paymentUrl?: string | null;
  onPaymentUrlChange?: (url: string | null) => void;
}

const CRYPTO_OPTIONS = [
  { id: 'BTC', name: 'Bitcoin (BTC)', network: 'Bitcoin' },
  { id: 'ETH', name: 'Ethereum (ETH)', network: 'ERC20' },
  { id: 'USDT', name: 'USDT', network: 'TRC20/ERC20' },
  { id: 'BNB', name: 'Binance Coin (BNB)', network: 'BSC' },
];

export const CryptoPayment = ({ amountUSD, walletAddress, plan, minUsd, paymentUrl: externalPaymentUrl, onPaymentUrlChange }: CryptoPaymentProps) => {
  const { t } = useLanguage();
  const [selectedCrypto, setSelectedCrypto] = useState<string>('USDT');
  const [loading, setLoading] = useState(false);
  const [internalPaymentUrl, setInternalPaymentUrl] = useState<string | null>(null);
  
  // Use external paymentUrl if provided, otherwise use internal
  const paymentUrl = externalPaymentUrl !== undefined ? externalPaymentUrl : internalPaymentUrl;
  const setPaymentUrl = (url: string | null) => {
    if (onPaymentUrlChange) {
      onPaymentUrlChange(url);
    } else {
      setInternalPaymentUrl(url);
    }
  };

// NOWPayments minimum varies; enforce dynamic minimum (fallback $10)
const meetsMinimum = amountUSD >= (minUsd ?? 10);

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
        console.log('Payment URL received:', url);
        setPaymentUrl(url);
        toast.success(t('crypto.payment_created', 'Đã tạo đơn thanh toán. Vui lòng quét QR code!'));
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

  const selectedCryptoInfo = CRYPTO_OPTIONS.find(c => c.id === selectedCrypto);

  return (
    <Card className="p-4 bg-background border-2">
      <div className="space-y-4">
        <div className="text-center">
          <h3 className="font-semibold mb-2">{t('crypto.title', 'Thanh toán bằng Cryptocurrency')}</h3>
          <p className="text-xs text-muted-foreground">
            {t('crypto.instant_payment', 'Thanh toán tức thời qua cổng thanh toán an toàn NowPayments')}
          </p>
        </div>

        {!meetsMinimum && (
          <Alert className="mb-4">
            <AlertDescription className="text-sm">
              <strong>{t('crypto.min_required', 'Tối thiểu')} ${minUsd ?? 10} USD</strong> - {t('crypto.min_desc', 'Thanh toán Crypto yêu cầu tối thiểu')} ${minUsd ?? 10} USD.
              {t('crypto.choose_larger', 'Vui lòng chọn gói lớn hơn hoặc sử dụng phương thức thanh toán khác.')}
            </AlertDescription>
          </Alert>
        )}

        {/* NowPayments Payment */}
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 p-4 rounded-lg border border-primary/20">
          {!paymentUrl ? (
            <>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="font-semibold text-sm">{t('crypto.instant_payment_title', 'Thanh toán tức thời')}</p>
                  <p className="text-xs text-muted-foreground">{t('crypto.instant_confirmation', 'Xác nhận ngay lập tức qua NowPayments')}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">${amountUSD}</p>
                  <p className="text-xs text-muted-foreground">{t('crypto.package', 'Gói')}: {plan}</p>
                </div>
              </div>
              
              <Button 
                onClick={handleOpenNowPayments}
                className="w-full bg-gradient-to-r from-primary to-purple-600 hover:from-primary/90 hover:to-purple-600/90"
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
                    {t('crypto.create_payment', 'Tạo đơn thanh toán')}
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <div className="text-center mb-4">
                <p className="font-semibold text-sm mb-1">{t('crypto.scan_qr', 'Quét QR Code để thanh toán')}</p>
                <p className="text-xs text-muted-foreground">{t('crypto.qr_instruction', 'QR code này chứa link đến trang thanh toán NowPayments với order tracking đầy đủ')}</p>
              </div>
              
              <div className="bg-white p-4 rounded-lg flex justify-center mb-4">
                <QRCodeSVG 
                  value={paymentUrl} 
                  size={200}
                  level="H"
                  includeMargin={true}
                />
              </div>
              
              <div className="space-y-2">
                <Button 
                  onClick={() => window.open(paymentUrl, '_blank')}
                  className="w-full"
                  variant="default"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  {t('crypto.open_payment', 'Mở trang thanh toán')}
                </Button>
                
                <Button 
                  onClick={() => {
                    navigator.clipboard.writeText(paymentUrl);
                    toast.success(t('crypto.url_copied', 'Đã copy link thanh toán!'));
                  }}
                  className="w-full"
                  variant="outline"
                >
                  <Copy className="h-4 w-4 mr-2" />
                  {t('crypto.copy_url', 'Copy link thanh toán')}
                </Button>
              </div>
              
              <Alert className="mt-3">
                <AlertDescription className="text-xs">
                  ✅ {t('crypto.qr_security', 'QR code này chứa URL chính thức từ NowPayments với order tracking. Thanh toán của bạn sẽ được xác nhận tự động.')}
                </AlertDescription>
              </Alert>
            </>
          )}
          
          <p className="text-xs text-muted-foreground text-center mt-3">
            {t('crypto.supported_coins', 'Hỗ trợ: BTC, ETH, USDT, USDC, LTC, TRX và 150+ loại coin khác')}
          </p>
        </div>

      </div>
    </Card>
  );
};
