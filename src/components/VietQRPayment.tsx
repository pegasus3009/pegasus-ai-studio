import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QrCode, Copy, RefreshCw, CheckCircle2, AlertTriangle, Clock } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { PaymentQRCode } from "./PaymentQRCode";

interface VietQRPaymentProps {
  packageId: string;
  packageName: string;
  amountUSD: number;
  amountVND: number;
  credits: number;
  onSuccess?: (transactionId: string) => void;
  autoCreate?: boolean;
}

interface BankDetails {
  bank_name?: string;
  bank_bin?: string;
  account_number?: string;
  account_name?: string;
}

const EXPIRATION_MINUTES = 30;
const AUTO_CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes in milliseconds

export const VietQRPayment = ({ 
  packageId, 
  packageName, 
  amountUSD, 
  amountVND,
  credits,
  onSuccess,
  autoCreate = false
}: VietQRPaymentProps) => {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null);
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const [paymentCreated, setPaymentCreated] = useState(false);
  const [vietqrEnabled, setVietqrEnabled] = useState(false);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);

  useEffect(() => {
    fetchBankDetails();
  }, []);

  // Auto-create payment if enabled
  useEffect(() => {
    if (autoCreate && !paymentCreated && !transactionId && vietqrEnabled && bankDetails) {
      createPayment();
    }
  }, [autoCreate, paymentCreated, transactionId, vietqrEnabled, bankDetails]);

  // Countdown timer
  useEffect(() => {
    if (!expiresAt) return;

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const expiry = new Date(expiresAt).getTime();
      const remaining = Math.max(0, expiry - now);
      
      setTimeRemaining(remaining);
      
      if (remaining === 0) {
        clearInterval(interval);
        toast.error(t('vietqr.expired', 'Mã thanh toán đã hết hạn. Vui lòng tạo mã mới.'));
        setPaymentCreated(false);
        setTransactionId(null);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt]);

  // Auto-check every 5 minutes
  useEffect(() => {
    if (!transactionId || !paymentCreated || timeRemaining === 0) return;

    const checkInterval = setInterval(() => {
      checkBankTransaction(false);
    }, AUTO_CHECK_INTERVAL);

    return () => clearInterval(checkInterval);
  }, [transactionId, paymentCreated, timeRemaining]);

  // Listen to transaction status changes
  useEffect(() => {
    if (!transactionId) return;

    const channel = supabase
      .channel('transaction-status')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'payment_transactions',
          filter: `id=eq.${transactionId}`
        },
        (payload) => {
          const newStatus = payload.new.status;
          if (newStatus === 'completed') {
            toast.success(t('vietqr.payment_success', 'Thanh toán thành công! Credits đã được cộng vào tài khoản.'));
            setPaymentCreated(false);
            if (onSuccess) {
              onSuccess(transactionId);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [transactionId, onSuccess]);

  const formatTime = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const fetchBankDetails = async () => {
    try {
      // First try to get from vietqr settings, fallback to bank_transfer
      let { data, error } = await supabase
        .from('payment_settings')
        .select('bank_details, is_enabled')
        .eq('payment_method', 'vietqr')
        .maybeSingle();

      // Fallback to bank_transfer if vietqr doesn't have bank_details
      if (!data?.bank_details || Object.keys(data.bank_details as object).length === 0) {
        const bankResult = await supabase
          .from('payment_settings')
          .select('bank_details, is_enabled')
          .eq('payment_method', 'bank_transfer')
          .maybeSingle();
        
        if (bankResult.data?.bank_details) {
          data = { ...bankResult.data, is_enabled: data?.is_enabled ?? bankResult.data.is_enabled };
        }
      }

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

      const expirationDate = new Date();
      expirationDate.setMinutes(expirationDate.getMinutes() + EXPIRATION_MINUTES);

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
          expires_at: expirationDate.toISOString(),
        }])
        .select()
        .single();

      if (txError) throw txError;

      setTransactionId(transaction.id);
      setExpiresAt(expirationDate);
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

  const checkBankTransaction = async (showToast = true) => {
    if (!transactionId) return;

    setChecking(true);
    try {
      if (showToast) {
        toast.info(t('vietqr.checking', 'Đang kiểm tra giao dịch...'));
      }

      const { data, error } = await supabase.functions.invoke('check-bank-transaction', {
        body: { transaction_id: transactionId }
      });

      if (error) throw error;

      if (data.status === 'completed') {
        toast.success(t('vietqr.payment_confirmed', 'Đã xác nhận thanh toán! Credits đã được cộng vào tài khoản.'));
        setPaymentCreated(false);
      } else if (data.verified === false && showToast) {
        toast.warning('Chưa tìm thấy giao dịch trong hệ thống ngân hàng. Vui lòng đợi 2-3 phút sau khi chuyển khoản thành công, sau đó bấm kiểm tra lại. Nếu vẫn không thấy, vui lòng liên hệ admin với mã giao dịch: ' + transactionId.substring(0, 8));
      } else if (showToast) {
        toast.info(t('vietqr.not_found', 'Chưa tìm thấy giao dịch. Vui lòng đợi hoặc thử lại sau.'));
      }

    } catch (error: any) {
      console.error('Check transaction error:', error);
      if (showToast) {
        toast.error(t('vietqr.check_failed', 'Không thể kiểm tra giao dịch. Vui lòng thử lại.'));
      }
    } finally {
      setChecking(false);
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
                {t('vietqr.scan_instruction', 'Quét mã QR bằng app ngân hàng để thanh toán. Credits sẽ được cộng tự động sau khi chuyển khoản thành công. Chú ý KHÔNG sửa Nội dung ghi chú thanh toán (reference code)')}
              </AlertDescription>
            </Alert>

            {timeRemaining > 0 && (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-orange-600" />
                  <span className="text-sm text-orange-800">
                    {t('vietqr.expires_in', 'Hết hạn sau')}: 
                  </span>
                </div>
                <span className="text-lg font-bold text-orange-600">
                  {formatTime(timeRemaining)}
                </span>
              </div>
            )}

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
                      <p className="text-xs font-medium text-orange-700 mt-2">
                        ⚠️ Lưu ý: Sau khi chuyển khoản thành công, vui lòng đợi 2-3 phút để ngân hàng xử lý giao dịch, sau đó bấm nút kiểm tra bên dưới.
                      </p>
                    </div>
                  </AlertDescription>
                </Alert>

                <Button
                  onClick={() => checkBankTransaction(true)}
                  disabled={checking || timeRemaining === 0}
                  variant="outline"
                  className="w-full"
                  size="lg"
                >
                  {checking ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      {t('vietqr.checking', 'Đang kiểm tra...')}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      {t('vietqr.check_button', 'Tôi đã chuyển khoản, vui lòng kiểm tra')}
                    </>
                  )}
                </Button>

                <p className="text-xs text-center text-muted-foreground">
                  {t('vietqr.auto_check', 'Hệ thống tự động kiểm tra mỗi 5 phút')}
                </p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};
