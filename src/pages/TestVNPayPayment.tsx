import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreditCard, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

export default function TestVNPayPayment() {
  const [amount, setAmount] = useState<string>("50000");
  const [loading, setLoading] = useState(false);
  const [paymentUrl, setPaymentUrl] = useState<string>("");
  const [transactionId, setTransactionId] = useState<string>("");

  const handleCreatePayment = async () => {
    try {
      setLoading(true);
      setPaymentUrl("");
      setTransactionId("");

      const amountVND = parseInt(amount);
      if (isNaN(amountVND) || amountVND < 10000) {
        toast.error("Số tiền phải từ 10.000 VNĐ trở lên");
        return;
      }

      // Get current session
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) {
        toast.error("Vui lòng đăng nhập để thực hiện thanh toán test");
        return;
      }

      // Create test transaction
      const { data: transaction, error: txError } = await supabase
        .from('payment_transactions')
        .insert({
          user_id: session.user.id,
          amount: amountVND,
          currency: 'VND',
          payment_method: 'vnpay',
          subscription_plan: 'Test Payment',
          status: 'pending',
          transaction_type: 'credit_purchase',
        })
        .select()
        .single();

      if (txError) throw txError;

      // Call VNPay edge function
      const returnUrl = `${window.location.origin}/payment-status?transactionId=${transaction.id}`;
      
      const { data: vnpayData, error: vnpayError } = await supabase.functions.invoke(
        'create-vnpay-payment',
        {
          body: {
            transactionId: transaction.id,
            amount: amountVND,
            packageName: `Test Payment - ${amountVND.toLocaleString('vi-VN')} VNĐ`,
            returnUrl: returnUrl,
          }
        }
      );

      if (vnpayError) throw vnpayError;

      if (vnpayData?.paymentUrl) {
        setPaymentUrl(vnpayData.paymentUrl);
        setTransactionId(transaction.id);
        toast.success("Đã tạo link thanh toán VNPay thành công!");
      } else {
        throw new Error('Không nhận được payment URL');
      }

    } catch (error: any) {
      console.error('VNPay test payment error:', error);
      toast.error(error.message || 'Không thể tạo thanh toán test. Vui lòng kiểm tra cấu hình VNPay.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Test Thanh Toán VNPay</h1>
            <p className="text-muted-foreground">
              Trang này dùng để kiểm tra cấu hình và tích hợp VNPay
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Tạo Giao Dịch Test
              </CardTitle>
              <CardDescription>
                Nhập số tiền (VNĐ) để tạo link thanh toán VNPay test
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Số tiền (VNĐ)</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="50000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  min="10000"
                  step="10000"
                />
                <p className="text-sm text-muted-foreground">
                  Tối thiểu: 10.000 VNĐ
                </p>
              </div>

              <Button 
                onClick={handleCreatePayment} 
                disabled={loading}
                className="w-full"
                size="lg"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Đang tạo thanh toán...
                  </>
                ) : (
                  <>
                    <CreditCard className="mr-2 h-4 w-4" />
                    Tạo Link Thanh Toán VNPay
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {paymentUrl && (
            <Card>
              <CardHeader>
                <CardTitle>QR Code Thanh Toán</CardTitle>
                <CardDescription>
                  Quét mã QR hoặc click link để thanh toán
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-center p-6 bg-white rounded-lg">
                  <QRCodeSVG 
                    value={paymentUrl} 
                    size={256}
                    level="H"
                    includeMargin
                  />
                </div>

                <div className="space-y-2">
                  <Label>Transaction ID</Label>
                  <div className="p-3 bg-muted rounded-md">
                    <code className="text-sm break-all">{transactionId}</code>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Payment URL</Label>
                  <div className="p-3 bg-muted rounded-md">
                    <code className="text-xs break-all">{paymentUrl}</code>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button 
                    onClick={() => window.open(paymentUrl, '_blank')}
                    className="flex-1"
                  >
                    Mở Trang Thanh Toán
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(paymentUrl);
                      toast.success("Đã copy link thanh toán");
                    }}
                  >
                    Copy Link
                  </Button>
                </div>

                <p className="text-sm text-muted-foreground text-center">
                  💡 Bạn có thể kiểm tra trạng thái giao dịch tại trang Payment History
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
