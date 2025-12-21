import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { Separator } from "@/components/ui/separator";
import { AdBanner } from "@/components/ads";
import { ExternalLink } from "lucide-react";

export const Footer = () => {
  const { t } = useLanguage();

  const partnerLinks = [
    { name: "Trợ lý Hành chính", url: "https://trolyhanhchinh.vn" },
    { name: "Trợ lý Giáo viên", url: "https://trolygiaovien.vn" },
    { name: "Thư viện Anime", url: "https://animegallery.space" },
  ];

  return (
    <footer className="border-t border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      {/* Ad Banner */}
      <AdBanner position="footer" className="border-b border-border/20" />
      
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col items-center gap-6">
          {/* Partner Links */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            {partnerLinks.map((link, index) => (
              <a
                key={index}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-primary/20 to-accent/20 border border-primary/30 text-primary hover:from-primary/30 hover:to-accent/30 hover:border-primary/50 transition-all duration-300 text-sm font-medium hover:scale-105 hover:shadow-[0_0_15px_hsl(var(--primary)/0.3)]"
              >
                {link.name}
                <ExternalLink className="w-3 h-3 opacity-70 group-hover:opacity-100 transition-opacity" />
              </a>
            ))}
          </div>

          {/* Navigation Links */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm">
            <Link 
              to="/faq" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {t('footer.faq', 'FAQ')}
            </Link>
            <Separator orientation="vertical" className="h-4" />
            <Link 
              to="/privacy-policy" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {t('footer.privacy', 'Privacy Policy')}
            </Link>
            <Separator orientation="vertical" className="h-4" />
            <Link 
              to="/terms-of-service" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {t('footer.terms', 'Terms of Service')}
            </Link>
            <Separator orientation="vertical" className="h-4" />
            <Link 
              to="/contact" 
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {t('footer.contact', 'Contact')}
            </Link>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            {t('footer.copyright', '© 2024. All rights reserved.')}
          </p>
        </div>
      </div>
    </footer>
  );
};
