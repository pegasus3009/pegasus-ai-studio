import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QrCode, Copy, RefreshCw, CheckCircle2, AlertTriangle } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { PaymentQRCode } from "./PaymentQRCode";

interface VietQRPaymentProps {
  packageId: string;
  packageName: string;
  amountUSD: number;
  amountVND: number;
  credits: number;
  onSuccess?: (transactionId: string) => void;
}

interface BankDetails {
  bank_name?: string;
  bank_bin?: string;
  account_number?: string;
  account_name?: string;
}

export const VietQRPayment = ({ 
  packageId, 
  packageName, 
  amountUSD, 
  amountVND,
  credits,
  onSuccess 
}: VietQRPaymentProps) => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null);
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const [paymentCreated, setPaymentCreated] = useState(false);
  const [vietqrEnabled, setVietqrEnabled] = useState(false);

  useEffect(() => {
    fetchBankDetails();
  }, []);

  const fetchBankDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('payment_settings')
        .select('bank_details, is_enabled')
        .eq('payment_method', 'bank_transfer')
        .maybeSingle();

      if (error) throw error;

      if (data?.bank_details) {
        const details = data.bank_details as BankDetails;
        setBankDetails(details);
        setVietqrEnabled(data.is_enabled && !!details.bank_bin && !!details.account_number);
      }
    } catch (error) {
      console.error('Error fetching bank details:', error);
      toast.error(t('vietqr.fetch_error', 'Không thể tải thông tin ngân hàng'));
    }
  };

  const createPayment = async () => {
    if (!bankDetails?.bank_bin || !bankDetails?.account_number) {
      toast.error(t('vietqr.not_configured', 'VietQR chưa được cấu hình. Vui lòng liên hệ admin.'));
      return;
    }

    setLoading(true);
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        toast.error(t('vietqr.session_error', 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.'));
        return;
      }

      // Create transaction
      const { data: transaction, error: txError } = await supabase
        .from('payment_transactions')
        .insert([{
          user_id: session.user.id,
          amount: amountVND,
          currency: 'VND',
          payment_method: 'qr_code',
          subscription_plan: packageName,
          status: 'pending',
          transaction_type: 'credit_purchase',
          credit_package_id: packageId,
          bank_info: bankDetails as any,
        }])
        .select()
        .single();

      if (txError) throw txError;

      setTransactionId(transaction.id);
      setPaymentCreated(true);
      toast.success(t('vietqr.payment_created', 'Đã tạo mã thanh toán. Vui lòng quét mã QR để chuyển khoản.'));
      
      if (onSuccess) {
        onSuccess(transaction.id);
      }

    } catch (error: any) {
      console.error('VietQR payment error:', error);
      toast.error(
        error.message || 
        t('vietqr.payment_failed', 'Không thể tạo mã thanh toán. Vui lòng thử lại.')
      );
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(t('vietqr.copied', `Đã sao chép ${label}`));
  };

  if (!vietqrEnabled) {
    return (
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          {t('vietqr.not_available', 'VietQR chưa được kích hoạt. Vui lòng chọn phương thức thanh toán khác.')}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode className="w-5 h-5" />
          {t('vietqr.title', 'Thanh toán VietQR')}
        </CardTitle>
        <CardDescription>
          {t('vietqr.description', 'Quét mã QR để chuyển khoản nhanh chóng')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!paymentCreated ? (
          <>
            <div className="bg-muted rounded-lg p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('vietqr.package', 'Gói')}:</span>
                <span className="font-semibold">{packageName}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('vietqr.credits', 'Credits')}:</span>
                <span className="font-semibold">{credits}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t('vietqr.amount', 'Số tiền')}:</span>
                <span className="font-semibold text-primary">{amountVND.toLocaleString('vi-VN')} VND</span>
              </div>
            </div>

            <Button 
              onClick={createPayment}
              disabled={loading}
              className="w-full"
              size="lg"
            >
              {loading ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  {t('vietqr.creating', 'Đang tạo mã...')}
                </>
              ) : (
                <>
                  <QrCode className="mr-2 h-4 w-4" />
                  {t('vietqr.create_qr', 'Tạo mã QR thanh toán')}
                </>
              )}
            </Button>
          </>
        ) : (
          <>
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                {t('vietqr.scan_instruction', 'Quét mã QR bằng app ngân hàng để thanh toán. Credits sẽ được cộng tự động sau khi chuyển khoản thành công.')}
              </AlertDescription>
            </Alert>

            {transactionId && bankDetails && (
              <div className="space-y-4">
                <PaymentQRCode
                  paymentMethod="bank_transfer"
                  amount={amountVND}
                  currency="VND"
                  transactionId={transactionId}
                  bankDetails={bankDetails}
                />

                <Alert className="bg-blue-50 border-blue-200">
                  <AlertDescription className="text-sm text-blue-800">
                    <div className="space-y-2">
                      <p className="font-semibold">
                        {t('vietqr.scan_qr_title', '✓ Quét mã QR để thanh toán tự động')}
                      </p>
                      <p className="text-xs">
                        {t('vietqr.scan_qr_desc', 'Tất cả thông tin đã được tự động điền sẵn trong app ngân hàng của bạn. Credits sẽ được cộng ngay sau khi xác nhận.')}
                      </p>
                    </div>
                  </AlertDescription>
                </Alert>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};
