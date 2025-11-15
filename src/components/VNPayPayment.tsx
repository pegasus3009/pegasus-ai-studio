import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CreditCard, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";

interface VNPayPaymentProps {
  packageId: string;
  packageName: string;
  amountUSD: number;
  amountVND: number;
  credits: number;
  onSuccess?: (transactionId: string) => void;
}

export const VNPayPayment = ({ 
  packageId, 
  packageName, 
  amountUSD, 
  amountVND,
  credits,
  onSuccess 
}: VNPayPaymentProps) => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);

  const handlePayWithVNPay = async () => {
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
          payment_method: 'vnpay',
          subscription_plan: packageName,
          status: 'pending',
          transaction_type: 'credit_purchase',
          credit_package_id: packageId,
        })
        .select()
        .single();

      if (txError) throw txError;

      // Call VNPay edge function to create payment link
      const returnUrl = `${window.location.origin}/payment-history?status=success`;
      
      const { data: vnpayData, error: vnpayError } = await supabase.functions.invoke(
        'create-vnpay-payment',
        {
          body: {
            transactionId: transaction.id,
            amount: amountVND,
            packageName: `${packageName} (${credits} credits)`,
            returnUrl: returnUrl, // Pass frontend's return URL for custom domain support
          }
        }
      );

      if (vnpayError) throw vnpayError;

      if (vnpayData?.paymentUrl) {
        // Open VNPay payment page in new window
        window.open(vnpayData.paymentUrl, '_blank');
        toast.success(t('premium.payment_window_opened', 'Cửa sổ thanh toán đã mở. Vui lòng hoàn tất thanh toán.'));
        
        if (onSuccess) {
          onSuccess(transaction.id);
        }
      } else {
        throw new Error('No payment URL received');
      }

    } catch (error: any) {
      console.error('VNPay payment error:', error);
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
          {t('premium.vnpay_payment', 'Thanh toán VNPay')}
        </CardTitle>
        <CardDescription>
          {t('premium.vnpay_payment_desc', 'Thanh toán an toàn qua cổng VNPay - hỗ trợ thẻ quốc tế')}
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
            💳 {t('premium.vnpay_accepted', 'Chấp nhận thẻ Visa, Mastercard, JCB, UnionPay và thẻ ATM nội địa')}
          </p>
        </div>

        <Button 
          onClick={handlePayWithVNPay}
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
              {t('premium.pay_with_vnpay', 'Thanh toán qua VNPay')}
            </>
          )}
        </Button>

        <p className="text-xs text-center text-muted-foreground">
          {t('premium.secure_payment_vnpay', 'Thanh toán được bảo mật bởi VNPay')}
        </p>
      </CardContent>
    </Card>
  );
};
