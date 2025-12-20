import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { 
  Download, 
  Share2, 
  Facebook,
  MessageCircle,
  Send,
  Copy,
  Check,
  Smartphone
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface VideoSocialShareProps {
  videoBlob: Blob;
  onDownload: () => void;
}

export function VideoSocialShare({ videoBlob, onDownload }: VideoSocialShareProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const shareText = t('video.share_text', 'Video AI tuyệt đẹp được tạo bởi Pegasus AI! 🎬✨');

  const handleNativeShare = async () => {
    if (!navigator.share) {
      toast.error(t('video.share_not_supported', 'Trình duyệt không hỗ trợ chia sẻ'));
      return;
    }

    setIsSharing(true);
    try {
      const file = new File([videoBlob], 'ai-video.webm', { type: 'video/webm' });
      
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'AI Video',
          text: shareText
        });
        toast.success(t('video.shared', 'Đã chia sẻ video!'));
      } else {
        // Fallback: share URL only
        await navigator.share({
          title: 'AI Video',
          text: shareText,
          url: window.location.href
        });
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        console.error('Share error:', error);
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyToClipboard = async () => {
    try {
      // Create a temporary URL for the video
      const url = URL.createObjectURL(videoBlob);
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(t('video.link_copied', 'Đã sao chép link video!'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('video.copy_failed', 'Không thể sao chép'));
    }
  };

  const openInstructionsForPlatform = (platform: string) => {
    const messages: Record<string, string> = {
      tiktok: t('video.tiktok_instructions', 
        '📱 Để đăng lên TikTok:\n1. Tải video về điện thoại\n2. Mở TikTok → Nhấn nút +\n3. Chọn video từ thư viện\n4. Thêm âm nhạc, text, hiệu ứng\n5. Đăng tải!'),
      instagram: t('video.instagram_instructions',
        '📱 Để đăng lên Instagram Reels:\n1. Tải video về điện thoại\n2. Mở Instagram → Tab Reels\n3. Chọn video từ thư viện\n4. Thêm nhạc, stickers\n5. Chia sẻ!'),
      facebook: t('video.facebook_instructions',
        '📱 Để đăng lên Facebook Reels:\n1. Tải video về điện thoại\n2. Mở Facebook → Nhấn "Reels"\n3. Chọn video từ thư viện\n4. Thêm nhạc, text\n5. Đăng tải!'),
      zalo: t('video.zalo_instructions',
        '📱 Để chia sẻ qua Zalo:\n1. Tải video về điện thoại\n2. Mở Zalo chat\n3. Nhấn icon hình ảnh/video\n4. Chọn video từ thư viện\n5. Gửi!')
    };
    
    toast.info(messages[platform], { 
      duration: 8000,
      style: { whiteSpace: 'pre-line' }
    });
  };

  const socialPlatforms = [
    {
      id: 'tiktok',
      name: 'TikTok',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
        </svg>
      ),
      color: 'bg-black hover:bg-gray-800'
    },
    {
      id: 'instagram',
      name: 'Instagram Reels',
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
        </svg>
      ),
      color: 'bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400 hover:opacity-90'
    },
    {
      id: 'facebook',
      name: 'Facebook Reels',
      icon: <Facebook className="w-5 h-5" />,
      color: 'bg-[#1877F2] hover:bg-[#166FE5]'
    },
    {
      id: 'zalo',
      name: 'Zalo',
      icon: <MessageCircle className="w-5 h-5" />,
      color: 'bg-[#0068FF] hover:bg-[#0058DD]'
    }
  ];

  return (
    <div className="space-y-4">
      {/* Primary actions */}
      <div className="flex gap-3">
        <Button 
          onClick={onDownload}
          className="flex-1 gap-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
          size="lg"
        >
          <Download className="w-5 h-5" />
          {t('video.download', 'Tải video')}
        </Button>
        
        {navigator.share && (
          <Button
            onClick={handleNativeShare}
            disabled={isSharing}
            variant="outline"
            size="lg"
            className="flex-1 gap-2"
          >
            {isSharing ? (
              <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <Share2 className="w-5 h-5" />
            )}
            {t('video.share', 'Chia sẻ')}
          </Button>
        )}
      </div>

      {/* Social platform buttons */}
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <Smartphone className="w-4 h-4" />
          {t('video.share_to_social', 'Đăng lên mạng xã hội:')}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {socialPlatforms.map((platform) => (
            <Button
              key={platform.id}
              onClick={() => openInstructionsForPlatform(platform.id)}
              className={`gap-2 text-white ${platform.color}`}
              variant="default"
            >
              {platform.icon}
              <span className="text-sm">{platform.name}</span>
            </Button>
          ))}
        </div>
      </div>

      {/* Copy link */}
      <Button
        variant="outline"
        onClick={handleCopyToClipboard}
        className="w-full gap-2"
      >
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? t('video.copied', 'Đã sao chép!') : t('video.copy_link', 'Sao chép link')}
      </Button>

      {/* Tips */}
      <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground space-y-1">
        <p>💡 <strong>{t('video.tip', 'Mẹo')}:</strong></p>
        <ul className="list-disc list-inside space-y-1 ml-2">
          <li>{t('video.tip_1', 'Tải video về điện thoại để đăng lên TikTok/Reels')}</li>
          <li>{t('video.tip_2', 'Thêm nhạc trending để tăng tương tác')}</li>
          <li>{t('video.tip_3', 'Dùng hashtag phù hợp: #AIart #AIvideo')}</li>
        </ul>
      </div>
    </div>
  );
}
