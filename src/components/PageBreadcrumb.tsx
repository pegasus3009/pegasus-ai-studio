import { Link, useLocation } from "react-router-dom";
import { Home, Shield } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

const routeTranslations: Record<string, { vi: string; en: string }> = {
  "/": { vi: "Trang chủ", en: "Home" },
  "/studio": { vi: "Studio", en: "Studio" },
  "/trends": { vi: "Xu hướng", en: "Trends" },
  "/restoration": { vi: "Phục hồi ảnh", en: "Restoration" },
  "/social-network-id": { vi: "Tạo thẻ ID chuyên nghiệp", en: "Create Professional ID Card" },
  "/history": { vi: "Lịch sử", en: "History" },
  "/profile": { vi: "Hồ sơ", en: "Profile" },
  "/top-up": { vi: "Nạp tiền", en: "Top Up" },
  "/credits-dashboard": { vi: "Quản lý Credits", en: "Credits Dashboard" },
  "/quota-dashboard": { vi: "Quản lý Quota", en: "Quota Dashboard" },
  "/referral": { vi: "Giới thiệu", en: "Referral" },
  "/my-styles": { vi: "Phong cách của tôi", en: "My Styles" },
  "/contact": { vi: "Liên hệ", en: "Contact" },
  "/faq": { vi: "Câu hỏi thường gặp", en: "FAQ" },
  "/privacy-policy": { vi: "Chính sách bảo mật", en: "Privacy Policy" },
  "/terms-of-service": { vi: "Điều khoản dịch vụ", en: "Terms of Service" },
  "/payment-history": { vi: "Lịch sử thanh toán", en: "Payment History" },
  "/transaction-history": { vi: "Lịch sử giao dịch", en: "Transaction History" },
  "/payment-status": { vi: "Trạng thái thanh toán", en: "Payment Status" },
  "/achievements": { vi: "Thành tựu", en: "Achievements" },
  // Admin routes
  "/admin": { vi: "Quản trị", en: "Admin" },
  "/admin/dashboard": { vi: "Bảng điều khiển", en: "Dashboard" },
  "/admin/users": { vi: "Quản lý người dùng", en: "User Management" },
  "/admin/credits": { vi: "Quản lý Credits", en: "Credits Management" },
  "/admin/credits-management": { vi: "Quản lý gói Credits", en: "Credits Package Management" },
  "/admin/payments": { vi: "Quản lý thanh toán", en: "Payment Management" },
  "/admin/payment-config": { vi: "Cấu hình thanh toán", en: "Payment Configuration" },
  "/admin/payment-methods": { vi: "Phương thức thanh toán", en: "Payment Methods" },
  "/admin/revenue": { vi: "Báo cáo doanh thu", en: "Revenue Report" },
  "/admin/banners": { vi: "Quản lý Banner", en: "Banner Management" },
  "/admin/trends": { vi: "Quản lý xu hướng", en: "Trends Management" },
  "/admin/creative-styles": { vi: "Quản lý phong cách sáng tạo", en: "Creative Styles Management" },
  "/admin/creative-library": { vi: "Thư viện sáng tạo", en: "Creative Library" },
  "/admin/style-analytics": { vi: "Phân tích phong cách", en: "Style Analytics" },
  "/admin/image-history": { vi: "Lịch sử xử lý ảnh", en: "Image History" },
  "/admin/error-logs": { vi: "Nhật ký lỗi", en: "Error Logs" },
  "/admin/fraud-alerts": { vi: "Cảnh báo gian lận", en: "Fraud Alerts" },
  "/admin/credit-codes": { vi: "Mã tín dụng", en: "Credit Codes" },
  "/admin/translations": { vi: "Quản lý dịch thuật", en: "Translation Management" },
  "/admin/navigation-settings": { vi: "Cài đặt điều hướng", en: "Navigation Settings" },
  "/admin/domain": { vi: "Quản lý tên miền", en: "Domain Management" },
  "/admin/vnpay-config": { vi: "Cấu hình VNPay", en: "VNPay Configuration" },
  "/admin/vietqr-logs": { vi: "Nhật ký VietQR", en: "VietQR Logs" },
  "/admin/payos-config": { vi: "Cấu hình PayOS", en: "PayOS Configuration" },
  "/admin/payos-transactions": { vi: "Giao dịch PayOS", en: "PayOS Transactions" },
  "/admin/nowpayments": { vi: "NowPayments", en: "NowPayments" },
  "/admin/nowpayments-config": { vi: "Cấu hình NowPayments", en: "NowPayments Configuration" },
  "/admin/translation-scanner": { vi: "Scanner Dịch thuật", en: "Translation Scanner" },
};

export function PageBreadcrumb() {
  const location = useLocation();
  const { language } = useLanguage();
  
  const pathSegments = location.pathname.split("/").filter(Boolean);
  const isAdminRoute = location.pathname.startsWith('/admin');
  
  // Build breadcrumb items
  const breadcrumbItems = [];
  let currentPath = "";
  
  for (let i = 0; i < pathSegments.length; i++) {
    currentPath += `/${pathSegments[i]}`;
    const translation = routeTranslations[currentPath];
    
    if (translation) {
      breadcrumbItems.push({
        path: currentPath,
        label: language === "vi" ? translation.vi : translation.en,
        isLast: i === pathSegments.length - 1,
      });
    }
  }
  
  // If we're on home page, don't show breadcrumb
  if (breadcrumbItems.length === 0) {
    return null;
  }
  
  const homeLabel = language === "vi" ? "Trang chủ" : "Home";
  
  const handleSmoothScroll = (e: React.MouseEvent<HTMLAnchorElement>) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  return (
    <div className={`sticky top-[73px] z-40 backdrop-blur-sm border-b py-2 md:py-3 px-3 md:px-4 animate-fade-in ${
      isAdminRoute 
        ? 'bg-gradient-to-r from-primary/10 via-purple-500/10 to-primary/10 border-primary/20' 
        : 'bg-background/95 border-border'
    }`}>
      <div className="max-w-7xl mx-auto">
        <Breadcrumb>
          <BreadcrumbList className="flex-wrap gap-y-1">
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link 
                  to="/" 
                  onClick={handleSmoothScroll}
                  className="flex items-center gap-1 md:gap-1.5 hover:text-primary transition-colors group"
                >
                  {isAdminRoute ? (
                    <Shield className="h-3.5 w-3.5 md:h-4 md:w-4 flex-shrink-0" />
                  ) : (
                    <Home className="h-3.5 w-3.5 md:h-4 md:w-4 flex-shrink-0" />
                  )}
                  <span className="text-xs md:text-sm hidden sm:inline">{homeLabel}</span>
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            
            {breadcrumbItems.map((item, index) => (
              <div key={item.path} className="contents">
                <BreadcrumbSeparator className={cn(
                  "flex-shrink-0",
                  isAdminRoute ? "text-primary/50" : ""
                )}>
                  <span className="text-xs md:text-sm">/</span>
                </BreadcrumbSeparator>
                <BreadcrumbItem>
                  {item.isLast ? (
                    <BreadcrumbPage className={cn(
                      "font-medium text-xs md:text-sm",
                      "max-w-[120px] sm:max-w-[200px] md:max-w-none truncate",
                      isAdminRoute ? 'text-primary' : 'text-foreground'
                    )}>
                      {item.label}
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      <Link 
                        to={item.path}
                        onClick={handleSmoothScroll}
                        className={cn(
                          "hover:text-primary transition-colors text-xs md:text-sm",
                          "max-w-[100px] sm:max-w-[150px] md:max-w-none truncate inline-block"
                        )}
                      >
                        {item.label}
                      </Link>
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </div>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
    </div>
  );
}
