import { Link, useLocation } from "react-router-dom";
import { Home } from "lucide-react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useLanguage } from "@/contexts/LanguageContext";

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
};

export function PageBreadcrumb() {
  const location = useLocation();
  const { language } = useLanguage();
  
  const pathSegments = location.pathname.split("/").filter(Boolean);
  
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
  
  return (
    <div className="sticky top-[73px] z-40 bg-background/95 backdrop-blur-sm border-b border-border py-3 px-4">
      <div className="max-w-7xl mx-auto">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/" className="flex items-center gap-1 hover:text-primary transition-colors">
                  <Home className="h-4 w-4" />
                  <span>{homeLabel}</span>
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            
            {breadcrumbItems.map((item, index) => (
              <div key={item.path} className="contents">
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {item.isLast ? (
                    <BreadcrumbPage className="text-foreground font-medium">
                      {item.label}
                    </BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink asChild>
                      <Link to={item.path} className="hover:text-primary transition-colors">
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
