import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { Separator } from "@/components/ui/separator";

export const Footer = () => {
  const { language } = useLanguage();

  return (
    <footer className="border-t border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col items-center gap-4">
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm">
            <Link 
              to="/faq" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {language === 'vi' ? 'Câu Hỏi Thường Gặp' : 'FAQ'}
            </Link>
            <Separator orientation="vertical" className="h-4" />
            <Link 
              to="/privacy-policy" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {language === 'vi' ? 'Chính Sách Bảo Mật' : 'Privacy Policy'}
            </Link>
            <Separator orientation="vertical" className="h-4" />
            <Link 
              to="/terms-of-service" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {language === 'vi' ? 'Điều Khoản Dịch Vụ' : 'Terms of Service'}
            </Link>
            <Separator orientation="vertical" className="h-4" />
            <Link 
              to="/contact" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {language === 'vi' ? 'Liên Hệ' : 'Contact'}
            </Link>
          </div>
          <p className="text-xs text-muted-foreground text-center">
            {language === 'vi' 
              ? '© 2024. Tất cả quyền được bảo lưu.' 
              : '© 2024. All rights reserved.'}
          </p>
        </div>
      </div>
    </footer>
  );
};
