import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { Sparkles, TrendingUp, Upload } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AdBanner } from "@/components/AdBanner";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const trendCategories = [
  {
    id: 1,
    title: "AI Avatar Styles",
    description: "Transform into different characters and styles",
    tag: "Popular",
    image: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&h=400&fit=crop",
    prompt: "Transform this photo into a stylized AI avatar with enhanced features, smooth skin tones, artistic lighting, and a modern digital art aesthetic. Keep the person's identity recognizable while adding creative enhancements."
  },
  {
    id: 2,
    title: "Vintage Filters",
    description: "Classic film and retro photo effects",
    tag: "Trending",
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=400&h=400&fit=crop",
    prompt: "Apply vintage film effects to this photo: add warm color grading with faded highlights, subtle grain texture, soft vignette, and nostalgic 1970s-1990s analog film characteristics. Create an authentic retro aesthetic."
  },
  {
    id: 3,
    title: "Fantasy Effects",
    description: "Magical and surreal transformations",
    tag: "Hot",
    image: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=400&h=400&fit=crop",
    prompt: "Transform this photo into a magical fantasy scene with ethereal lighting, mystical atmosphere, sparkling particles, enchanted colors, and surreal elements. Add fantasy elements like glowing effects or magical ambiance while maintaining the subject's essence."
  },
  {
    id: 4,
    title: "Professional Portraits",
    description: "Studio-quality professional headshots",
    tag: "New",
    image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop",
    prompt: "Convert this photo into a professional studio-quality portrait: enhance skin retouching, add professional studio lighting, optimize composition, clean background, improve sharpness, and create a polished corporate headshot look suitable for LinkedIn or business use."
  },
  {
    id: 5,
    title: "Anime Style",
    description: "Convert photos to anime art style",
    tag: "Popular",
    image: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400&h=400&fit=crop",
    prompt: "Transform this photo into anime art style with characteristic large expressive eyes, smooth cel-shaded coloring, clean line art, vibrant colors, and typical anime aesthetic. Maintain the person's distinctive features while applying Japanese animation style."
  },
  {
    id: 6,
    title: "Cinematic Looks",
    description: "Hollywood movie-inspired color grading",
    tag: "Trending",
    image: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=400&h=400&fit=crop",
    prompt: "Apply Hollywood cinematic color grading to this photo: add dramatic teal and orange tones, enhance contrast, create film-like depth, add subtle lens flare effects, and achieve a professional movie poster aesthetic with moody atmospheric lighting."
  }
];

export default function Trends() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [uploadedImage, setUploadedImage] = useState<string | null>(() => {
    return sessionStorage.getItem('trends_uploaded') || null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persist uploaded image to sessionStorage
  useEffect(() => {
    if (uploadedImage) {
      sessionStorage.setItem('trends_uploaded', uploadedImage);
    } else {
      sessionStorage.removeItem('trends_uploaded');
    }
  }, [uploadedImage]);

  useEffect(() => {
    if (!user) {
      toast.error("Please sign in to apply trend styles");
      navigate("/auth");
    }
  }, [user, navigate]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }

      // Validate file size (10MB max)
      const maxSize = 10 * 1024 * 1024; // 10MB in bytes
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        setUploadedImage(event.target?.result as string);
        toast.success("Ảnh đã được tải lên thành công! Chọn phong cách để áp dụng.");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleApplyStyle = async (trendTitle: string, trendPrompt: string) => {
    if (!uploadedImage) {
      toast.error("Vui lòng tải ảnh lên trước!");
      return;
    }

    setIsProcessing(true);
    setSelectedStyle(trendTitle);
    setProgress(0);
    toast.info(`Đang áp dụng ${trendTitle}...`);

    // Simulate progress animation
    let progressInterval: NodeJS.Timeout | null = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) return 90;
        return prev + Math.random() * 15;
      });
    }, 500);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để áp dụng phong cách");
        navigate("/auth");
        return;
      }

      console.log('Calling process-image with:', { operation: 'trend', trendTitle });
      
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: uploadedImage, 
          operation: 'trend',
          prompt: trendPrompt,
          trendId: trendTitle
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      console.log('Response received:', { hasData: !!data, hasError: !!error, data });

      if (error) {
        console.error('Edge function error:', error);
        throw new Error(error.message || 'Xử lý ảnh thất bại');
      }

      if (!data) {
        throw new Error('Không nhận được phản hồi từ server');
      }

      if (data.error) {
        throw new Error(data.error);
      }

      if (data.processedImageUrl) {
        if (progressInterval) clearInterval(progressInterval);
        progressInterval = null;
        setProgress(100);
        
        // Show success message with remaining quota for free users
        if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
          toast.success(`Áp dụng phong cách thành công! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`);
        } else if (data.isPremium) {
          toast.success("Áp dụng phong cách thành công! (Premium - Không giới hạn)");
        } else {
          toast.success("Áp dụng phong cách thành công!");
        }
        
        setTimeout(() => {
          navigate("/history");
        }, 1000);
      } else {
        throw new Error("Không nhận được ảnh đã xử lý");
      }
    } catch (error: any) {
      if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
      }
      
      console.error('Style application error:', error);
      
      const errorMsg = error?.message || String(error);
      if (errorMsg.includes('giới hạn') && errorMsg.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else if (errorMsg.includes('Rate limit') || errorMsg.includes('429')) {
        toast.error("Đã vượt quá giới hạn AI. Vui lòng thử lại sau.");
      } else if (errorMsg.includes('credits') || errorMsg.includes('402')) {
        toast.error("Hết credit AI. Vui lòng nâng cấp gói Premium.");
      } else {
        toast.error(errorMsg || "Không thể áp dụng phong cách. Vui lòng thử lại.");
      }
    } finally {
      if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
      }
      setIsProcessing(false);
      setSelectedStyle(null);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        <Header />
        <AdBanner />
        
        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl">
            {/* Page Header */}
            <div className="mb-12 text-center animate-slide-up">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 mb-4">
                <TrendingUp className="w-4 h-4 text-accent" />
                <span className="text-sm font-medium">What's Hot</span>
              </div>
              <h1 className="text-4xl font-bold mb-3">Trend Library</h1>
              <p className="text-muted-foreground text-lg">
                Khám phá và áp dụng các hiệu ứng ảnh AI mới nhất (Tối đa 10MB)
              </p>
            </div>

            {/* Upload Section - Moved to top */}
            <Card className="mb-12 p-8 text-center bg-gradient-card border-2 border-dashed border-primary/30 animate-slide-up">
              <Upload className="w-12 h-12 mx-auto mb-4 text-primary" />
              <h2 className="text-2xl font-bold mb-2">Tải ảnh lên</h2>
              <p className="text-muted-foreground mb-6">
                {uploadedImage ? "✓ Ảnh đã tải lên! Chọn phong cách bên dưới để áp dụng." : "Tải ảnh của bạn lên và chọn phong cách yêu thích"}
              </p>
              <input
                ref={fileInputRef}
                id="trends-file-input"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="sr-only"
              />
              <label htmlFor="trends-file-input">
                <Button size="lg" className="bg-cta hover:bg-cta/90 pointer-events-none" asChild>
                  <span className="cursor-pointer pointer-events-auto">
                    <Upload className="w-5 h-5 mr-2" />
                    {uploadedImage ? 'Đổi ảnh' : 'Tải ảnh lên'}
                  </span>
                </Button>
              </label>
              {uploadedImage && (
                <div className="mt-6">
                  <img 
                    src={uploadedImage} 
                    alt="Uploaded preview" 
                    className="max-h-48 mx-auto rounded-lg border-2 border-primary/20"
                  />
                </div>
              )}
            </Card>

          {/* Trends Grid */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {trendCategories.map((trend, index) => (
              <Card
                key={trend.id}
                className="group border-border hover:border-primary/50 transition-all duration-300 hover:shadow-lg animate-slide-up p-6"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                {isProcessing && selectedStyle === trend.title ? (
                  <div className="w-full animate-fade-in">
                    <div className="text-center">
                      <Sparkles className="w-12 h-12 mx-auto mb-3 text-primary animate-pulse" />
                      <p className="text-sm font-medium text-foreground mb-2">Đang áp dụng {trend.title}...</p>
                      <Progress value={progress} className="mb-2" />
                      <p className="text-xs text-muted-foreground">{Math.round(progress)}% hoàn thành</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <Badge className="mb-2 bg-primary/90 text-primary-foreground">
                          {trend.tag}
                        </Badge>
                        <h3 className="font-bold text-lg mb-2">{trend.title}</h3>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{trend.description}</p>
                    
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button 
                          size="sm" 
                          className="w-full bg-gradient-primary hover:opacity-90"
                          onClick={() => handleApplyStyle(trend.title, trend.prompt)}
                          disabled={isProcessing || !uploadedImage}
                        >
                          <Sparkles className="w-4 h-4 mr-2" />
                          Áp dụng
                        </Button>
                      </TooltipTrigger>
                      {(!uploadedImage || isProcessing) && (
                        <TooltipContent>
                          <p>{!uploadedImage ? "Vui lòng tải ảnh lên trước" : "Đang xử lý..."}</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </>
                )}
              </Card>
            ))}
          </div>
        </div>
      </main>
    </div>
    </TooltipProvider>
  );
}
