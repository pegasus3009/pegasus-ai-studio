import { QRCodeSVG } from "qrcode.react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { useRef } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

interface PaymentQRCodeProps {
  paymentMethod: string;
  amount: number;
  currency?: string;
  transactionId?: string;
  bankDetails?: {
    bank_name?: string;
    bank_bin?: string;
    account_number?: string;
    account_name?: string;
    payos_link?: string;
    payos_payment_url?: string;
  };
  walletAddress?: string;
}

export const PaymentQRCode = ({ paymentMethod, amount, currency = 'USD', transactionId, bankDetails, walletAddress }: PaymentQRCodeProps) => {
  const { t } = useLanguage();
  const qrRef = useRef<HTMLDivElement>(null);
  
  // Convert to VND if needed
  const amountInVND = currency === 'VND' ? amount : amount * 25000;
  const formattedAmount = amountInVND.toLocaleString('vi-VN');
  
  const generateQRContent = () => {
    if (paymentMethod === "bank_transfer" && bankDetails) {
      // If there's a PayOS payment link, generate QR for it
      if (bankDetails.payos_payment_url) {
        return bankDetails.payos_payment_url;
      }
      
      // Always use VietQR with transaction-specific details if no PayOS URL
      const { bank_bin, account_number, account_name } = bankDetails;
      if (!bank_bin || !account_number || !account_name) return null;
      
      // Include transaction ID in description for manual verification
      const description = transactionId ? `GD${transactionId.slice(-8)}` : `topup ${formattedAmount}`;
      return `https://api.vietqr.io/image/${bank_bin}-${account_number}-o2Su2jV.jpg?accountName=${encodeURIComponent(account_name)}&amount=${amountInVND}&addInfo=${encodeURIComponent(description)}`;
    }
    
    if (paymentMethod === "momo" && walletAddress) {
      // Momo deeplink format
      return `https://nhantien.momo.vn/${walletAddress}?amount=${amountInVND}&note=${encodeURIComponent(`Topup ${formattedAmount} VND`)}`;
    }
    
    return null;
  };

  const qrContent = generateQRContent();

  if (!qrContent) return null;

  const handleDownloadQR = async () => {
    try {
      if (paymentMethod === "bank_transfer") {
        // Download VietQR image directly
        const response = await fetch(qrContent);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `QR-Payment-${formattedAmount}VND.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        // Download Momo QR from SVG
        const svg = qrRef.current?.querySelector('svg');
        if (!svg) return;
        
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const svgData = new XMLSerializer().serializeToString(svg);
        const img = new Image();
        
        img.onload = () => {
          canvas.width = img.width;
          canvas.height = img.height;
          ctx?.drawImage(img, 0, 0);
          
          canvas.toBlob((blob) => {
            if (blob) {
              const url = window.URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `QR-Momo-${formattedAmount}VND.png`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              window.URL.revokeObjectURL(url);
            }
          });
        };
        
        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
      }
      
      toast.success(t('qrcode.downloaded', 'Đã tải ảnh QR code!'));
    } catch (error) {
      console.error('Error downloading QR:', error);
      toast.error(t('qrcode.download_error', 'Không thể tải ảnh QR code'));
    }
  };

  return (
    <Card className="p-4 bg-background border-2">
      <div className="text-center space-y-4">
        <div className="text-sm font-medium text-muted-foreground">
          {paymentMethod === "bank_transfer" ? (
            <div>
              <p>{t('qrcode.scan_to_transfer', 'Quét mã QR để chuyển khoản')}</p>
              <p className="text-xs text-yellow-600 dark:text-yellow-500 mt-1">
                ({t('qrcode.vietnam_only', 'Chỉ dành cho người dùng Việt Nam')})
              </p>
            </div>
          ) : (
            t('qrcode.scan_momo', 'Quét mã QR để thanh toán Momo')
          )}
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
          <div ref={qrRef} className="flex justify-center bg-white p-4 rounded-lg inline-block mx-auto">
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
            {t('qrcode.amount', 'Số tiền')}: <span className="font-bold text-foreground">{formattedAmount} VND</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {t('qrcode.description', 'Nội dung')}: <span className="font-mono text-foreground">{transactionId ? `GD${transactionId.slice(-8)}` : `Topup ${formattedAmount} VND`}</span>
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={handleDownloadQR}
          className="w-full"
        >
          <Download className="h-4 w-4 mr-2" />
          {t('qrcode.download', 'Tải ảnh QR code thanh toán')}
        </Button>

        <p className="text-xs text-muted-foreground italic">
          * {t('qrcode.upload_note', 'Sau khi chuyển khoản, vui lòng chụp ảnh bill và upload bên dưới')}
        </p>
      </div>
    </Card>
  );
};
