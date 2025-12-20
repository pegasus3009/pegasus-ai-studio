import { useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { Share2, Facebook, Send, Copy, Check, MessageCircle } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface SocialShareButtonsProps {
  imageUrl: string;
  prompt?: string;
  variant?: "default" | "dropdown" | "inline";
  size?: "sm" | "default" | "lg";
  className?: string;
}

export function SocialShareButtons({
  imageUrl,
  prompt = "",
  variant = "dropdown",
  size = "default",
  className = ""
}: SocialShareButtonsProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  
  const shareText = prompt 
    ? `${t('share.text_with_prompt', 'Xem ảnh AI tuyệt đẹp này')}: ${prompt.slice(0, 100)}${prompt.length > 100 ? '...' : ''}` 
    : t('share.text_default', 'Xem ảnh AI tuyệt đẹp được tạo bởi AI!');
  
  // Use page URL for sharing (more reliable than image URL for social platforms)
  const shareUrl = window.location.href;

  const handleFacebookShare = () => {
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`,
      "_blank",
      "width=600,height=400"
    );
  };

  const handleTwitterShare = () => {
    window.open(
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
      "_blank",
      "width=600,height=400"
    );
  };

  const handleZaloShare = () => {
    // Zalo share - uses mobile deep link or web
    const zaloUrl = `https://zalo.me/share?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(shareText)}`;
    window.open(zaloUrl, "_blank");
  };

  const handleTelegramShare = () => {
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
      "_blank",
      "width=600,height=400"
    );
  };

  const handlePinterestShare = () => {
    window.open(
      `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}&media=${encodeURIComponent(imageUrl)}&description=${encodeURIComponent(shareText)}`,
      "_blank",
      "width=600,height=400"
    );
  };

  const handleMessengerShare = () => {
    window.open(
      `https://www.facebook.com/dialog/send?app_id=966242223397117&link=${encodeURIComponent(shareUrl)}&redirect_uri=${encodeURIComponent(window.location.origin)}`,
      "_blank",
      "width=600,height=400"
    );
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(imageUrl);
      setCopied(true);
      toast.success(t('share.copied', 'Đã sao chép liên kết!'));
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast.error(t('share.copy_failed', 'Không thể sao chép liên kết'));
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('share.title', 'Ảnh AI'),
          text: shareText,
          url: shareUrl,
        });
      } catch (error) {
        // User cancelled or share failed
        console.log('Share cancelled or failed');
      }
    }
  };

  const shareButtons = [
    { 
      name: "Facebook", 
      icon: <Facebook className="w-4 h-4" />, 
      onClick: handleFacebookShare,
      color: "hover:bg-[#1877F2] hover:text-white"
    },
    { 
      name: "X (Twitter)", 
      icon: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>, 
      onClick: handleTwitterShare,
      color: "hover:bg-black hover:text-white"
    },
    { 
      name: "Zalo", 
      icon: <MessageCircle className="w-4 h-4" />, 
      onClick: handleZaloShare,
      color: "hover:bg-[#0068FF] hover:text-white"
    },
    { 
      name: "Telegram", 
      icon: <Send className="w-4 h-4" />, 
      onClick: handleTelegramShare,
      color: "hover:bg-[#0088cc] hover:text-white"
    },
    { 
      name: "Pinterest", 
      icon: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0a12 12 0 0 0-4.373 23.18c-.1-.937-.188-2.376.04-3.4.205-.925 1.323-5.612 1.323-5.612s-.338-.675-.338-1.675c0-1.567.91-2.738 2.042-2.738.963 0 1.428.724 1.428 1.59 0 .97-.617 2.42-.934 3.766-.266 1.124.564 2.04 1.674 2.04 2.01 0 3.552-2.12 3.552-5.18 0-2.71-1.947-4.604-4.728-4.604-3.22 0-5.11 2.416-5.11 4.916 0 .974.374 2.017.84 2.585.093.113.106.212.08.327-.086.358-.28 1.125-.317 1.282-.05.206-.163.25-.376.15-1.404-.654-2.28-2.708-2.28-4.357 0-3.544 2.576-6.8 7.428-6.8 3.9 0 6.93 2.78 6.93 6.49 0 3.87-2.44 6.99-5.83 6.99-1.14 0-2.21-.59-2.58-1.29l-.7 2.68c-.253.975-.938 2.197-1.394 2.942A12 12 0 1 0 12 0z"/></svg>, 
      onClick: handlePinterestShare,
      color: "hover:bg-[#E60023] hover:text-white"
    },
    { 
      name: "Messenger", 
      icon: <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.086-2.242c1.09.301 2.246.464 3.445.464 6.627 0 12-4.974 12-11.111C24 4.974 18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26L10.732 8l3.131 3.259L19.752 8l-6.561 6.963z"/></svg>, 
      onClick: handleMessengerShare,
      color: "hover:bg-[#0084FF] hover:text-white"
    },
  ];

  if (variant === "inline") {
    return (
      <div className={`flex flex-wrap gap-2 ${className}`}>
        {shareButtons.map((btn) => (
          <Button
            key={btn.name}
            variant="outline"
            size={size}
            onClick={btn.onClick}
            className={`gap-2 transition-colors ${btn.color}`}
            title={btn.name}
          >
            {btn.icon}
            <span className="hidden sm:inline">{btn.name}</span>
          </Button>
        ))}
        <Button
          variant="outline"
          size={size}
          onClick={handleCopyLink}
          className="gap-2"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span className="hidden sm:inline">{copied ? t('share.copied_short', 'Đã sao chép') : t('share.copy', 'Sao chép')}</span>
        </Button>
      </div>
    );
  }

  if (variant === "dropdown") {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size={size} className={`gap-2 ${className}`}>
            <Share2 className="w-4 h-4" />
            {t('share.button', 'Chia sẻ')}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {shareButtons.map((btn) => (
            <DropdownMenuItem
              key={btn.name}
              onClick={btn.onClick}
              className={`gap-2 cursor-pointer ${btn.color}`}
            >
              {btn.icon}
              {btn.name}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem
            onClick={handleCopyLink}
            className="gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? t('share.copied_short', 'Đã sao chép') : t('share.copy_link', 'Sao chép link')}
          </DropdownMenuItem>
          {navigator.share && (
            <DropdownMenuItem
              onClick={handleNativeShare}
              className="gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              {t('share.more', 'Chia sẻ thêm...')}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  // Default variant - just a share button with native share or dropdown
  return (
    <Button 
      variant="outline" 
      size={size} 
      onClick={navigator.share ? handleNativeShare : undefined}
      className={`gap-2 ${className}`}
    >
      <Share2 className="w-4 h-4" />
      {t('share.button', 'Chia sẻ')}
    </Button>
  );
}
