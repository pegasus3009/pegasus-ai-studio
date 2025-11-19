import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CreditCard, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

interface CardPaymentProps {
  packageId: string;
  packageName: string;
  amountUSD: number;
  amountVND: number;
  credits: number;
  onSuccess?: (transactionId: string) => void;
}

export const CardPayment = ({ 
  packageId, 
  packageName, 
  amountUSD, 
  amountVND,
  credits,
  onSuccess 
}: CardPaymentProps) => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);

  const handlePayWithCard = async () => {
    try {
      setLoading(true);

      // Refresh session
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        toast.error(t('premium.session_error', 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.'));
        return;
      }

      // Create transaction
      const { data: transaction, error: txError } = await supabase
        .from('payment_transactions')
        .insert({
          user_id: session.user.id,
          amount: amountVND,
          currency: 'VND',
          payment_method: 'card',
          subscription_plan: packageName,
          status: 'pending',
          transaction_type: 'credit_purchase',
          credit_package_id: packageId,
        })
        .select()
        .single();

      if (txError) throw txError;

      // Call PayOS edge function to create payment link
      const { data: payosData, error: payosError } = await supabase.functions.invoke(
        'create-payos-payment',
        {
          body: {
            transactionId: transaction.id,
            amount: amountVND,
            packageName: `${packageName} (${credits} credits)`,
          }
        }
      );

      if (payosError) throw payosError;

      // Check if PayOS returned fallback to static QR
      if (payosData?.useStaticQR) {
        const errorMsg = payosData?.payosError?.description || 
          payosData?.message || 
          'PayOS không khả dụng hiện tại';
        
        toast.error(
          `PayOS: ${errorMsg}`,
          { 
            duration: 7000,
            description: 'Vui lòng sử dụng phương thức Chuyển khoản VietQR thay thế.'
          }
        );
        return;
      }

      if (payosData?.paymentUrl) {
        // Open PayOS payment page in new window
        window.open(payosData.paymentUrl, '_blank');
        toast.success(t('premium.payment_window_opened', 'Cửa sổ thanh toán đã mở. Vui lòng hoàn tất thanh toán.'));
        
        if (onSuccess) {
          onSuccess(transaction.id);
        }
      } else {
        throw new Error(t('premium.no_payment_url', 'Không nhận được URL thanh toán. Vui lòng thử phương thức khác.'));
      }

    } catch (error: any) {
      console.error('Card payment error:', error);
      toast.error(
        error.message || 
        t('premium.payment_failed', 'Không thể tạo thanh toán. Vui lòng thử lại.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="w-5 h-5" />
          {t('premium.card_payment', 'Thanh toán bằng thẻ')}
        </CardTitle>
        <CardDescription>
          {t('premium.card_payment_desc', 'Thanh toán an toàn qua cổng thanh toán PayOS')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-muted rounded-lg p-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{t('premium.package', 'Gói')}:</span>
            <span className="font-semibold">{packageName}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{t('premium.credits', 'Credits')}:</span>
            <span className="font-semibold">{credits}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{t('premium.amount', 'Số tiền')}:</span>
            <span className="font-semibold">{amountVND.toLocaleString('vi-VN')}đ</span>
          </div>
          <div className="flex justify-between text-xs text-muted-foreground border-t pt-2">
            <span>~${amountUSD.toFixed(2)} USD</span>
          </div>
        </div>

        <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
          <p className="text-sm text-blue-800 dark:text-blue-200">
            💳 {t('premium.card_accepted', 'Chấp nhận thẻ Visa, Mastercard, JCB, và thẻ ATM nội địa')}
          </p>
        </div>

        <Button 
          onClick={handlePayWithCard}
          disabled={loading}
          className="w-full"
          size="lg"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t('premium.processing', 'Đang xử lý...')}
            </>
          ) : (
            <>
              <CreditCard className="w-4 h-4 mr-2" />
              {t('premium.pay_with_card', 'Thanh toán bằng thẻ')}
            </>
          )}
        </Button>

        <p className="text-xs text-center text-muted-foreground">
          {t('premium.secure_payment', 'Thanh toán được bảo mật bởi PayOS')}
        </p>
      </CardContent>
    </Card>
  );
};
