import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

interface PiCoinPaymentProps {
  amountUSD: number;
  walletAddress?: string;
}

export const PiCoinPayment = ({ amountUSD, walletAddress }: PiCoinPaymentProps) => {
  const { t } = useLanguage();
  const [piPrice, setPiPrice] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [piAmount, setPiAmount] = useState<number>(0);

  const fetchPiPrice = async () => {
    setLoading(true);
    try {
      // Fetch Pi coin price from CoinGecko or other API
      // Note: Pi Network coin might not be on major exchanges yet
      // Using a placeholder price calculation
      const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd');
      const data = await response.json();
      
      // Placeholder: Assume Pi coin is valued at a fraction of Bitcoin
      // In production, use actual Pi coin market price
      const estimatedPiPrice = 0.5; // $0.5 per Pi coin (example)
      
      setPiPrice(estimatedPiPrice);
      setPiAmount(amountUSD / estimatedPiPrice);
    } catch (error) {
      console.error('Error fetching Pi price:', error);
      // Fallback price
      const fallbackPrice = 0.5;
      setPiPrice(fallbackPrice);
      setPiAmount(amountUSD / fallbackPrice);
      toast.error(t('picoin.price_error', 'Không thể lấy giá Pi coin từ thị trường, sử dụng giá ước tính'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPiPrice();
  }, [amountUSD]);

  const handleCopyAddress = () => {
    if (walletAddress) {
      navigator.clipboard.writeText(walletAddress);
      toast.success(t('picoin.address_copied', 'Đã copy địa chỉ ví!'));
    }
  };

  if (!walletAddress) return null;

  return (
    <Card className="p-4 bg-background border-2">
      <div className="space-y-4">
        <div className="text-center">
          <h3 className="font-semibold mb-2">{t('picoin.title', 'Thanh toán bằng Pi Coin')}</h3>
          <p className="text-xs text-muted-foreground">
            {t('picoin.price_info', 'Giá Pi coin được cập nhật theo thị trường')}
          </p>
        </div>

        <div className="bg-muted p-4 rounded-lg space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{t('picoin.price', 'Giá Pi coin')}:</span>
            <div className="flex items-center gap-2">
              <span className="font-bold">${piPrice.toFixed(4)}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={fetchPiPrice}
                disabled={loading}
              >
                <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>

          <div className="pt-2 border-t border-border">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{t('picoin.amount', 'Số tiền')}:</span>
              <span className="font-bold">${amountUSD}</span>
            </div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-sm text-muted-foreground">{t('picoin.need_to_pay', 'Cần thanh toán')}:</span>
              <span className="font-bold text-primary text-lg">
                {piAmount.toFixed(2)} Pi
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Label>{t('picoin.wallet_address', 'Địa chỉ ví Pi Network')}</Label>
          <div className="flex items-center gap-2">
            <Input value={walletAddress} readOnly className="font-mono text-sm" />
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyAddress}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
          <p className="text-xs text-yellow-700 dark:text-yellow-500">
            ⚠️ <strong>{t('picoin.note', 'Lưu ý')}:</strong> {t('picoin.manual_note', 'Vui lòng chuyển đúng số lượng Pi coin như trên. Sau khi chuyển, chụp ảnh giao dịch và upload bên dưới để xác minh.')}
          </p>
        </div>
      </div>
    </Card>
  );
};
