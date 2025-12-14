import { useCredits } from "@/hooks/useCredits";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Coins, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

const LOW_CREDIT_THRESHOLD = 5;
const DISMISS_KEY = "low_credit_banner_dismissed";

export const LowCreditBanner = () => {
  const { credits, loading } = useCredits();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Check if banner was dismissed today
    const dismissedDate = localStorage.getItem(DISMISS_KEY);
    if (dismissedDate === new Date().toISOString().split('T')[0]) {
      setDismissed(true);
    }
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    // Only dismiss for today
    localStorage.setItem(DISMISS_KEY, new Date().toISOString().split('T')[0]);
  };

  const handleTopUp = () => {
    navigate('/top-up');
  };

  // Don't show if loading, dismissed, or credits are sufficient
  if (loading || dismissed || credits.available_credits >= LOW_CREDIT_THRESHOLD || credits.available_credits < 0) {
    return null;
  }

  // Don't show if user has never had credits (new user)
  if (credits.total_credits === 0) {
    return null;
  }

  const isVeryLow = credits.available_credits <= 2;
  const isEmpty = credits.available_credits === 0;

  return (
    <div 
      className={`fixed top-16 left-0 right-0 z-40 px-4 py-3 flex items-center justify-between gap-4 shadow-lg transition-all ${
        isEmpty 
          ? 'bg-destructive text-destructive-foreground' 
          : isVeryLow 
            ? 'bg-orange-500 text-white' 
            : 'bg-yellow-500/90 text-yellow-950'
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {isEmpty ? (
          <Coins className="h-5 w-5 flex-shrink-0 animate-pulse" />
        ) : (
          <AlertTriangle className="h-5 w-5 flex-shrink-0" />
        )}
        <p className="text-sm font-medium truncate">
          {isEmpty ? (
            language === 'vi' 
              ? '💳 Bạn đã hết credits! Nạp ngay để tiếp tục sử dụng.'
              : '💳 You are out of credits! Top up now to continue.'
          ) : isVeryLow ? (
            language === 'vi'
              ? `⚠️ Chỉ còn ${credits.available_credits} credits! Nạp thêm để không bị gián đoạn.`
              : `⚠️ Only ${credits.available_credits} credits left! Top up to avoid interruption.`
          ) : (
            language === 'vi'
              ? `📢 Còn ${credits.available_credits} credits. Nạp thêm để sử dụng liên tục!`
              : `📢 ${credits.available_credits} credits remaining. Top up for uninterrupted usage!`
          )}
        </p>
      </div>
      
      <div className="flex items-center gap-2 flex-shrink-0">
        <Button 
          size="sm" 
          variant={isEmpty ? "secondary" : "default"}
          onClick={handleTopUp}
          className={isEmpty ? "bg-white text-destructive hover:bg-white/90" : ""}
        >
          <Coins className="h-4 w-4 mr-1" />
          {language === 'vi' ? 'Nạp Credits' : 'Top Up'}
        </Button>
        
        {!isEmpty && (
          <Button 
            size="icon" 
            variant="ghost" 
            className="h-8 w-8 hover:bg-black/10"
            onClick={handleDismiss}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
};
