import { QRCodeSVG } from "qrcode.react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy } from "lucide-react";
import { toast } from "sonner";

interface PaymentQRCodeProps {
  paymentMethod: string;
  amount: number;
  currency?: string;
  bankDetails?: {
    bank_name?: string;
    bank_bin?: string;
    account_number?: string;
    account_name?: string;
  };
  walletAddress?: string;
}

export const PaymentQRCode = ({ paymentMethod, amount, currency = 'USD', bankDetails, walletAddress }: PaymentQRCodeProps) => {
  // Convert to VND if needed
  const amountInVND = currency === 'VND' ? amount : amount * 25000;
  const formattedAmount = amountInVND.toLocaleString('vi-VN');
  
  const generateQRContent = () => {
    if (paymentMethod === "bank_transfer" && bankDetails) {
      // VietQR format
      const { bank_bin, account_number, account_name } = bankDetails;
      if (!bank_bin || !account_number || !account_name) return null;
      
      // Format: https://img.vietqr.io/image/{BANK_BIN}-{ACCOUNT_NO}-{TEMPLATE}.png?amount={AMOUNT}&addInfo={INFO}&accountName={NAME}
      const description = `Topup ${formattedAmount} VND`;
      return `https://img.vietqr.io/image/${bank_bin}-${account_number}-compact.png?amount=${amountInVND}&addInfo=${encodeURIComponent(description)}&accountName=${encodeURIComponent(account_name)}`;
    }
    
    if (paymentMethod === "momo" && walletAddress) {
      // Momo deeplink format
      return `https://nhantien.momo.vn/${walletAddress}?amount=${amountInVND}&note=${encodeURIComponent(`Topup ${formattedAmount} VND`)}`;
    }
    
    return null;
  };

  const qrContent = generateQRContent();

  if (!qrContent) return null;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(qrContent);
    toast.success("Đã copy link thanh toán!");
  };

  return (
    <Card className="p-4 bg-background border-2">
      <div className="text-center space-y-4">
        <div className="text-sm font-medium text-muted-foreground">
          {paymentMethod === "bank_transfer" ? "Quét mã QR để chuyển khoản" : "Quét mã QR để thanh toán Momo"}
        </div>
        
        {paymentMethod === "bank_transfer" ? (
          <div className="flex justify-center">
            <img 
              src={qrContent} 
              alt="VietQR Code"
              className="max-w-[280px] rounded-lg shadow-lg"
            />
          </div>
        ) : (
          <div className="flex justify-center bg-white p-4 rounded-lg inline-block mx-auto">
            <QRCodeSVG 
              value={qrContent}
              size={256}
              level="H"
              includeMargin={true}
            />
          </div>
        )}

        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Số tiền: <span className="font-bold text-foreground">{formattedAmount} VND</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Nội dung: <span className="font-mono text-foreground">Topup {formattedAmount} VND</span>
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={handleCopyLink}
          className="w-full"
        >
          <Copy className="h-4 w-4 mr-2" />
          Copy link thanh toán
        </Button>

        <p className="text-xs text-muted-foreground italic">
          * Sau khi chuyển khoản, vui lòng chụp ảnh bill và upload bên dưới
        </p>
      </div>
    </Card>
  );
};
