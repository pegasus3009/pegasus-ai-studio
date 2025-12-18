import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Download, Facebook, Twitter, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SharedImageData {
  id: string;
  prompt: string;
  image_url: string;
  created_at: string;
}

const SharedImage = () => {
  const { token } = useParams<{ token: string }>();
  const [image, setImage] = useState<SharedImageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchImage = async () => {
      if (!token) {
        setError("Link không hợp lệ");
        setLoading(false);
        return;
      }

      const { data, error: fetchError } = await supabase
        .from("ai_generated_images")
        .select("id, prompt, image_url, created_at")
        .eq("share_token", token)
        .eq("is_public", true)
        .single();

      if (fetchError || !data) {
        setError("Ảnh không tồn tại hoặc đã bị ẩn");
      } else {
        setImage(data);
        // Update page title
        document.title = `Ảnh AI - ${data.prompt.slice(0, 50)}`;
      }
      setLoading(false);
    };

    fetchImage();
  }, [token]);

  const handleDownload = async () => {
    if (!image) return;
    const response = await fetch(image.image_url);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ai-image-${image.id}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shareUrl = window.location.href;
  const shareText = `Xem ảnh AI tuyệt đẹp này: ${image?.prompt || ""}`;

  const shareFacebook = () => {
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, "_blank");
  };

  const shareTwitter = () => {
    window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`, "_blank");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !image) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold text-foreground">Không tìm thấy ảnh</h1>
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={() => window.location.href = "/"} className="gap-2">
          <Home className="w-4 h-4" />
          Về trang chủ
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-card rounded-xl shadow-lg overflow-hidden border border-border">
          <img
            src={image.image_url}
            alt={image.prompt}
            className="w-full h-auto object-contain max-h-[70vh]"
          />
          
          <div className="p-6 space-y-4">
            <p className="text-foreground text-lg">{image.prompt}</p>
            
            <div className="flex flex-wrap gap-3">
              <Button onClick={handleDownload} className="gap-2">
                <Download className="w-4 h-4" />
                Tải xuống
              </Button>
              
              <Button variant="outline" onClick={shareFacebook} className="gap-2">
                <Facebook className="w-4 h-4" />
                Facebook
              </Button>
              
              <Button variant="outline" onClick={shareTwitter} className="gap-2">
                <Twitter className="w-4 h-4" />
                Twitter
              </Button>
            </div>
            
            <p className="text-xs text-muted-foreground">
              Tạo lúc: {new Date(image.created_at).toLocaleString("vi-VN")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SharedImage;
