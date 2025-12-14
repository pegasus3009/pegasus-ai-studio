import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { Facebook, Twitter, Link2, Check, Share2 } from "lucide-react";
import { toast } from "sonner";

interface Badge {
  id: string;
  name: string;
  name_vi: string;
  description: string;
  description_vi: string;
  icon: string;
  xp_reward: number;
}

interface ShareAchievementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  badge: Badge | null;
}

const ShareAchievementDialog = ({ open, onOpenChange, badge }: ShareAchievementDialogProps) => {
  const { language } = useLanguage();
  const [copied, setCopied] = useState(false);

  if (!badge) return null;

  const badgeName = language === 'vi' ? badge.name_vi : badge.name;
  const badgeDescription = language === 'vi' ? badge.description_vi : badge.description;
  
  const shareText = language === 'vi' 
    ? `🏆 Tôi vừa đạt được huy hiệu "${badgeName}" trên Pegasus AI! ${badgeDescription}`
    : `🏆 I just earned the "${badgeName}" badge on Pegasus AI! ${badgeDescription}`;
  
  const shareUrl = window.location.origin;
  const encodedText = encodeURIComponent(shareText);
  const encodedUrl = encodeURIComponent(shareUrl);

  const shareToFacebook = () => {
    const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`;
    window.open(facebookUrl, '_blank', 'width=600,height=400');
    toast.success(language === 'vi' ? 'Đang mở Facebook...' : 'Opening Facebook...');
  };

  const shareToTwitter = () => {
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`;
    window.open(twitterUrl, '_blank', 'width=600,height=400');
    toast.success(language === 'vi' ? 'Đang mở Twitter...' : 'Opening Twitter...');
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setCopied(true);
      toast.success(language === 'vi' ? 'Đã sao chép vào clipboard!' : 'Copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error(language === 'vi' ? 'Không thể sao chép' : 'Failed to copy');
    }
  };

  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: badgeName,
          text: shareText,
          url: shareUrl,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          toast.error(language === 'vi' ? 'Không thể chia sẻ' : 'Failed to share');
        }
      }
    } else {
      copyToClipboard();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            {language === 'vi' ? 'Chia sẻ huy hiệu' : 'Share Achievement'}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-4">
          {/* Badge Preview */}
          <div className="flex flex-col items-center gap-2 p-4 bg-gradient-to-br from-primary/10 to-primary/5 rounded-xl border border-primary/20">
            <span className="text-4xl">{badge.icon}</span>
            <h3 className="font-semibold text-lg">{badgeName}</h3>
            <p className="text-sm text-muted-foreground text-center max-w-xs">
              {badgeDescription}
            </p>
            <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded-full">
              +{badge.xp_reward} XP
            </span>
          </div>

          {/* Share Buttons */}
          <div className="flex flex-col gap-3 w-full">
            <Button
              onClick={shareToFacebook}
              className="w-full bg-[#1877F2] hover:bg-[#1877F2]/90 text-white"
            >
              <Facebook className="h-5 w-5 mr-2" />
              Facebook
            </Button>

            <Button
              onClick={shareToTwitter}
              className="w-full bg-[#1DA1F2] hover:bg-[#1DA1F2]/90 text-white"
            >
              <Twitter className="h-5 w-5 mr-2" />
              Twitter / X
            </Button>

            <Button
              onClick={copyToClipboard}
              variant="outline"
              className="w-full"
            >
              {copied ? (
                <>
                  <Check className="h-5 w-5 mr-2 text-green-500" />
                  {language === 'vi' ? 'Đã sao chép!' : 'Copied!'}
                </>
              ) : (
                <>
                  <Link2 className="h-5 w-5 mr-2" />
                  {language === 'vi' ? 'Sao chép link' : 'Copy Link'}
                </>
              )}
            </Button>

            {typeof navigator.share === 'function' && (
              <Button
                onClick={nativeShare}
                variant="secondary"
                className="w-full"
              >
                <Share2 className="h-5 w-5 mr-2" />
                {language === 'vi' ? 'Chia sẻ khác...' : 'More options...'}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShareAchievementDialog;
