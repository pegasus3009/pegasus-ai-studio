import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

interface SharedCardData {
  id: string;
  full_name: string;
  platform: string;
  title: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  bio: string | null;
  result_url: string;
  created_at: string;
}

export default function SharedCard() {
  const { token } = useParams<{ token: string }>();
  const [card, setCard] = useState<SharedCardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadSharedCard();
  }, [token]);

  const loadSharedCard = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from('social_network_ids')
        .select('*')
        .eq('share_token', token)
        .eq('is_public', true)
        .single();

      if (fetchError || !data) {
        setError('Không tìm thấy thẻ hoặc thẻ không được chia sẻ công khai');
        return;
      }

      setCard(data);
    } catch (err) {
      console.error('Error loading shared card:', err);
      setError('Có lỗi xảy ra khi tải thẻ');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (!card) return;

    const link = document.createElement('a');
    link.href = card.result_url;
    link.download = `${card.platform}-card-${card.full_name}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Đã tải xuống thẻ!');
  };

  const handleShare = async () => {
    const url = window.location.href;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Thẻ ${card?.platform} của ${card?.full_name}`,
          text: `Xem thẻ ${card?.platform} của tôi`,
          url: url,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          copyToClipboard(url);
        }
      }
    } else {
      copyToClipboard(url);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Đã sao chép link!');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardContent className="p-8 text-center">
            <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-primary" />
            <p className="text-muted-foreground">Đang tải thẻ...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !card) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardContent className="p-8 text-center">
            <div className="text-6xl mb-4">🔍</div>
            <h2 className="text-2xl font-bold mb-2">Không tìm thấy thẻ</h2>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button onClick={() => window.location.href = '/'}>
              Về trang chủ
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <Card className="shadow-2xl">
          <CardContent className="p-6">
            <div className="text-center mb-6">
              <h1 className="text-3xl font-bold mb-2">
                Thẻ {card.platform} của {card.full_name}
              </h1>
              <p className="text-muted-foreground">
                Được chia sẻ ngày {new Date(card.created_at).toLocaleDateString('vi-VN')}
              </p>
            </div>

            <div className="bg-muted rounded-lg p-4 mb-6">
              <img
                src={card.result_url}
                alt={`${card.platform} card`}
                className="w-full rounded-lg shadow-lg"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div>
                <h3 className="font-semibold mb-2">Thông tin</h3>
                <div className="space-y-2 text-sm">
                  <p><strong>Tên:</strong> {card.full_name}</p>
                  {card.title && <p><strong>Chức danh:</strong> {card.title}</p>}
                  {card.phone && <p><strong>Điện thoại:</strong> {card.phone}</p>}
                  {card.email && <p><strong>Email:</strong> {card.email}</p>}
                  {card.website && <p><strong>Website:</strong> {card.website}</p>}
                </div>
              </div>
              {card.bio && (
                <div>
                  <h3 className="font-semibold mb-2">Giới thiệu</h3>
                  <p className="text-sm text-muted-foreground">{card.bio}</p>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <Button onClick={handleDownload} className="flex-1">
                <Download className="w-4 h-4 mr-2" />
                Tải xuống
              </Button>
              <Button onClick={handleShare} variant="outline" className="flex-1">
                <Share2 className="w-4 h-4 mr-2" />
                Chia sẻ
              </Button>
            </div>

            <div className="mt-6 pt-6 border-t text-center">
              <p className="text-sm text-muted-foreground mb-2">
                Bạn cũng muốn tạo thẻ đẹp như thế này?
              </p>
              <Button variant="link" onClick={() => window.location.href = '/social-network-id'}>
                Tạo thẻ của bạn ngay →
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}