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
      // VietQR format for bank transfer QR codes
      // PayOS URLs should be encoded into QR, not displayed as images
      if (bankDetails.bank_bin && bankDetails.account_number) {
        // VietQR format: https://img.vietqr.io/image/[BANK_BIN]-[ACCOUNT_NO]-[TEMPLATE].png?amount=[AMOUNT]&addInfo=[DESCRIPTION]
        const description = transactionId ? `GD${transactionId.slice(-8)}` : `Topup ${formattedAmount} VND`;
        return `https://img.vietqr.io/image/${bankDetails.bank_bin}-${bankDetails.account_number}-compact.png?amount=${amountInVND}&addInfo=${encodeURIComponent(description)}&accountName=${encodeURIComponent(bankDetails.account_name || '')}`;
      }
      
      // Fallback to PayOS URLs encoded as QR codes
      if (bankDetails.payos_payment_url) {
        return bankDetails.payos_payment_url;
      }
      
      if (bankDetails.payos_link) {
        return bankDetails.payos_link;
      }
      
      return null;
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
      // Download QR from SVG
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
            link.download = `QR-Payment-${formattedAmount}VND.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
          }
        });
      };
      
      img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
      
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
              <p>{t('qrcode.scan_to_transfer', 'Quét mã QR để thanh toán')}</p>
              <p className="text-xs text-yellow-600 dark:text-yellow-500 mt-1">
                ({t('qrcode.vietnam_only', 'Chỉ dành cho người dùng Việt Nam')})
              </p>
            </div>
          ) : (
            t('qrcode.scan_momo', 'Quét mã QR để thanh toán Momo')
          )}
        </div>
        
        <div ref={qrRef} className="flex justify-center bg-white p-4 rounded-lg inline-block mx-auto">
          {/* VietQR API returns actual images, PayOS URLs need to be encoded */}
          {bankDetails?.bank_bin && bankDetails?.account_number ? (
            <img 
              src={qrContent} 
              alt="VietQR Payment Code"
              className="w-64 h-64 object-contain"
              onError={(e) => {
                console.error('VietQR image failed to load');
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <QRCodeSVG 
              value={qrContent}
              size={256}
              level="H"
              includeMargin={true}
            />
          )}
        </div>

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
