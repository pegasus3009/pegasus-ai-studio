import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { Sparkles, TrendingUp, Upload, Wand2, ImageIcon } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { compressImage } from "@/lib/imageUtils";
import { ProcessingProgress } from "@/components/ProcessingProgress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { CreativeStylesLibrary } from "@/components/CreativeStylesLibrary";
import { ImageComparisonSlider } from "@/components/ImageComparisonSlider";

interface TrendTemplate {
  id: string;
  title: string;
  description: string;
  tag: string;
  base_prompt: string;
  preview_image_url: string | null;
  custom_prompts: string[];
}

export default function Trends() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, tDynamic, language } = useLanguage();
  const [uploadedImage, setUploadedImage] = useState<string | null>(() => {
    return sessionStorage.getItem('trends_uploaded') || null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [trends, setTrends] = useState<TrendTemplate[]>([]);
  const [loadingTrends, setLoadingTrends] = useState(true);
  
  // Custom style states
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [analyzedPrompt, setAnalyzedPrompt] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [autoAnalyze, setAutoAnalyze] = useState(() => {
    return localStorage.getItem('trends_auto_analyze') !== 'false';
  });
  
  // Result states
  const [processedImage, setProcessedImage] = useState<string | null>(null);
const [lastUsedPrompt, setLastUsedPrompt] = useState<string>("");
const [quotaDialogOpen, setQuotaDialogOpen] = useState(false);
  // Persist auto-analyze setting
  useEffect(() => {
    localStorage.setItem('trends_auto_analyze', String(autoAnalyze));
  }, [autoAnalyze]);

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
    } else {
      fetchTrends();
    }
  }, [user, navigate]);

  const fetchTrends = async () => {
    const { data, error } = await supabase
      .from("trend_templates")
      .select("id, title, description, tag, base_prompt, preview_image_url, custom_prompts")
      .eq("is_active", true)
      .order("display_order", { ascending: true });

    if (error) {
      console.error("Error fetching trends:", error);
    } else {
      const formattedData = (data || []).map(trend => ({
        ...trend,
        custom_prompts: Array.isArray(trend.custom_prompts) ? trend.custom_prompts as string[] : []
      }));
      setTrends(formattedData);
    }
    setLoadingTrends(false);
  };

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

    try {
      // Compress image before sending to AI
      setProgress(10);
      const compressedImage = await compressImage(uploadedImage, 2, 2048);
      setProgress(20);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để áp dụng phong cách");
        navigate("/auth");
        return;
      }

      console.log('Calling process-image with:', { operation: 'trend', trendTitle });
      setProgress(30);
      
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: compressedImage,
          operation: 'trend',
          prompt: trendPrompt,
          trendId: trendTitle
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      setProgress(60);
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

      setProgress(90);

      if (data.processedImageUrl) {
        setProgress(100);
        setProcessedImage(data.processedImageUrl);
        setLastUsedPrompt(trendPrompt);
        
        // Show success message with remaining quota for free users
        if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
          toast.success(`Áp dụng phong cách thành công! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`);
        } else if (data.isPremium) {
          toast.success("Áp dụng phong cách thành công! (Premium - Không giới hạn)");
        } else {
          toast.success("Áp dụng phong cách thành công!");
        }
      } else {
        throw new Error("Không nhận được ảnh đã xử lý");
      }
    } catch (error: any) {
      console.error('Style application error:', error);
      
      const errorMsg = error?.message || String(error);
      const lower = errorMsg.toLowerCase();
      if (lower.includes('quota') || lower.includes('hết quota')) {
        setQuotaDialogOpen(true);
      } else if (lower.includes('giới hạn') && lower.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else if (lower.includes('rate limit') || lower.includes('429')) {
        toast.error("Đã vượt quá giới hạn AI. Vui lòng thử lại sau.");
      } else if (lower.includes('credits') || lower.includes('402')) {
        toast.error("Hết credit AI. Vui lòng nâng cấp gói Premium.");
      } else {
        toast.error(errorMsg || "Không thể áp dụng phong cách. Vui lòng thử lại.");
      }
    } finally {
      setIsProcessing(false);
      setSelectedStyle(null);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleAnalyzeImage = async () => {
    if (!referenceImage) {
      toast.error("Vui lòng tải ảnh tham chiếu lên!");
      return;
    }

    setIsAnalyzing(true);
    toast.info("Đang phân tích ảnh...");

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập");
        return;
      }

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: referenceImage, 
          operation: 'analyze-style',
          language: language
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Phân tích thất bại');
      }

      if (data?.prompt) {
        const characterNote = "\n\n⚠️ GHI CHÚ QUAN TRỌNG: Giữ nguyên nhân vật, khuôn mặt, tư thế và bố cục từ ảnh gốc. CHỈ áp dụng phong cách nghệ thuật, màu sắc, texture và kỹ thuật từ ảnh tham chiếu này vào ảnh gốc.";
        const enhancedPrompt = data.prompt + characterNote;
        setAnalyzedPrompt(enhancedPrompt);
        setCustomPrompt(enhancedPrompt);
        toast.success("Đã phân tích ảnh thành công! Lưu ý: Sẽ giữ nguyên nhân vật từ ảnh gốc.");
      }
    } catch (error: any) {
      console.error('Analysis error:', error);
      const msg = error?.message || "Không thể phân tích ảnh";
      if (msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('hết quota')) {
        setQuotaDialogOpen(true);
      } else {
        toast.error(msg);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApplyCustomStyle = async () => {
    // If no main image but has reference image, use reference as main image
    const imageToProcess = uploadedImage || referenceImage;
    
    if (!imageToProcess) {
      toast.error("Vui lòng tải ảnh lên (phần trên hoặc ảnh tham chiếu)!");
      return;
    }

    if (!customPrompt.trim()) {
      toast.error("Vui lòng nhập hoặc phân tích prompt!");
      return;
    }

    // Temporarily set uploaded image if using reference
    if (!uploadedImage && referenceImage) {
      setUploadedImage(referenceImage);
    }

    await handleApplyStyle("Custom Style", customPrompt);
  };

  const handleReferenceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const imageData = event.target?.result as string;
        setReferenceImage(imageData);
        
        // Tự động phân tích ảnh nếu được bật
        if (!autoAnalyze) {
          toast.success("Ảnh tham chiếu đã được tải lên!");
          return;
        }
        
        toast.success("Ảnh tham chiếu đã được tải lên! Đang phân tích...");
        setIsAnalyzing(true);
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            toast.error("Vui lòng đăng nhập");
            setIsAnalyzing(false);
            return;
          }

          const { data, error } = await supabase.functions.invoke('process-image', {
            body: { 
              imageUrl: imageData, 
              operation: 'analyze-style',
              language: language
            },
            headers: {
              Authorization: `Bearer ${session.access_token}`
            }
          });

          if (error || data?.error) {
            const errorMsg = data?.error || error?.message || 'Phân tích thất bại';
            if (errorMsg.toLowerCase().includes('quota') || errorMsg.toLowerCase().includes('hết quota')) {
              setQuotaDialogOpen(true);
              return;
            }
            throw new Error(errorMsg);
          }

          if (data?.prompt) {
            const characterNote = "\n\n⚠️ GHI CHÚ QUAN TRỌNG: Giữ nguyên nhân vật, khuôn mặt, tư thế và bố cục từ ảnh gốc. CHỈ áp dụng phong cách nghệ thuật, màu sắc, texture và kỹ thuật từ ảnh tham chiếu này vào ảnh gốc.";
            const enhancedPrompt = data.prompt + characterNote;
            setAnalyzedPrompt(enhancedPrompt);
            setCustomPrompt(enhancedPrompt);
            toast.success("Đã phân tích ảnh thành công! Lưu ý: Sẽ giữ nguyên nhân vật từ ảnh gốc.");
          }
        } catch (error: any) {
          console.error('Analysis error:', error);
          const errorMsg = error?.message || "Không thể phân tích ảnh";
          toast.error(`${errorMsg}. Vui lòng nhập prompt thủ công.`);
        } finally {
          setIsAnalyzing(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        <Header />
        
        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl">
            {/* Page Header */}
            <div className="mb-12 text-center animate-slide-up">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 mb-4">
                <TrendingUp className="w-4 h-4 text-accent" />
                <span className="text-sm font-medium">{t('trends.badge.hot', 'What\'s Hot')}</span>
              </div>
              <h1 className="text-4xl font-bold mb-3">{t('trends.title')}</h1>
              <p className="text-muted-foreground text-lg">
                {t('trends.description')}
              </p>
            </div>

            {/* Tabs for Preset and Custom Styles */}
            <Tabs defaultValue="presets" className="mb-8">
              <TabsList className="grid w-full max-w-4xl mx-auto grid-cols-3 h-auto p-2 bg-gradient-to-r from-muted/50 via-muted to-muted/50 backdrop-blur-sm border-2 border-border/50 shadow-xl">
                <TabsTrigger 
                  value="presets"
                  className="relative h-14 text-base font-semibold data-[state=active]:bg-gradient-to-br data-[state=active]:from-primary data-[state=active]:to-primary/80 data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg hover:shadow-md transition-all duration-300 data-[state=active]:scale-105 group"
                >
                  <div className="absolute inset-0 bg-primary/10 rounded-md opacity-0 group-hover:opacity-100 transition-opacity" />
                  <Sparkles className="w-5 h-5 mr-2 relative z-10" />
                  <span className="relative z-10">{t('trends.tabs.preset')}</span>
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-1 bg-primary rounded-full group-data-[state=active]:w-3/4 transition-all duration-300" />
                </TabsTrigger>
                <TabsTrigger 
                  value="custom"
                  className="relative h-14 text-base font-semibold data-[state=active]:bg-gradient-to-br data-[state=active]:from-accent data-[state=active]:to-accent/80 data-[state=active]:text-accent-foreground data-[state=active]:shadow-lg hover:shadow-md transition-all duration-300 data-[state=active]:scale-105 group"
                >
                  <div className="absolute inset-0 bg-accent/10 rounded-md opacity-0 group-hover:opacity-100 transition-opacity" />
                  <Wand2 className="w-5 h-5 mr-2 relative z-10" />
                  <span className="relative z-10">{t('trends.tabs.custom')}</span>
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-1 bg-accent rounded-full group-data-[state=active]:w-3/4 transition-all duration-300" />
                </TabsTrigger>
                <TabsTrigger 
                  value="creative"
                  className="relative h-14 text-base font-semibold data-[state=active]:bg-gradient-to-br data-[state=active]:from-[hsl(var(--feature-trends))] data-[state=active]:to-[hsl(var(--feature-trends))]/80 data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg hover:shadow-md transition-all duration-300 data-[state=active]:scale-105 group"
                >
                  <div className="absolute inset-0 bg-[hsl(var(--feature-trends))]/10 rounded-md opacity-0 group-hover:opacity-100 transition-opacity" />
                  <TrendingUp className="w-5 h-5 mr-2 relative z-10" />
                  <span className="relative z-10">Sáng tạo</span>
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-1 bg-[hsl(var(--feature-trends))] rounded-full group-data-[state=active]:w-3/4 transition-all duration-300" />
                </TabsTrigger>
              </TabsList>

              <TabsContent value="presets" className="mt-6 space-y-6">
                {/* Comparison Result Section */}
                {processedImage && uploadedImage && (
                  <Card className="p-8 bg-gradient-card animate-slide-up">
                    <h2 className="text-2xl font-bold mb-6 text-center">Kết quả - Kéo thanh để so sánh</h2>
                    <div className="mb-6">
                      <ImageComparisonSlider
                        beforeImage={uploadedImage}
                        afterImage={processedImage}
                        beforeLabel="Ảnh gốc"
                        afterLabel="Đã xử lý"
                      />
                    </div>
                    <div className="flex flex-wrap gap-3 justify-center">
                      <Button 
                        onClick={() => handleApplyStyle(selectedStyle || "Custom Style", lastUsedPrompt)}
                        disabled={isProcessing}
                        className="bg-gradient-primary"
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        {t('trends.result.regenerate')}
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={() => {
                          setProcessedImage(null);
                          setLastUsedPrompt("");
                        }}
                      >
                        {t('trends.result.choose_other')}
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={() => navigate("/history")}
                      >
                        {t('trends.result.view_history')}
                      </Button>
                    </div>
                  </Card>
                )}

                {/* Trends Grid */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {loadingTrends ? (
                    Array(6).fill(0).map((_, i) => (
                      <Card key={i} className="p-6 animate-pulse">
                        <div className="h-24 bg-muted rounded mb-4" />
                        <div className="h-4 bg-muted rounded mb-2" />
                        <div className="h-3 bg-muted rounded" />
                      </Card>
                    ))
                  ) : (
                    trends.map((trend, index) => (
                        <Card
                        key={trend.id}
                        className="group border-border hover:border-primary/50 transition-all duration-300 hover:shadow-lg animate-slide-up p-6"
                        style={{ animationDelay: `${index * 100}ms` }}
                      >
                        {isProcessing && selectedStyle === trend.title ? (
                          <ProcessingProgress isProcessing={true} onProgressUpdate={setProgress} />
                        ) : (
                          <>
                            {trend.preview_image_url && (
                              <div className="mb-4 overflow-hidden rounded-lg">
                                <img 
                                  src={trend.preview_image_url} 
                                  alt={trend.title}
                                  className="w-full h-40 object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              </div>
                            )}
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <Badge className="mb-2 bg-primary/90 text-primary-foreground">
                                  {trend.tag}
                                </Badge>
                                <h3 className="font-bold text-lg mb-2">{trend.title}</h3>
                              </div>
                            </div>
                            <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{trend.description}</p>
                            
                            {!uploadedImage ? (
                              <div className="space-y-2">
                                <label htmlFor={`upload-${trend.id}`}>
                                  <Button 
                                    size="sm" 
                                    className="w-full bg-gradient-primary hover:opacity-90"
                                    variant="default"
                                    asChild
                                  >
                                    <span className="cursor-pointer">
                                      <Upload className="w-4 h-4 mr-2" />
                                      Tải ảnh & áp dụng
                                    </span>
                                  </Button>
                                </label>
                                <input
                                  id={`upload-${trend.id}`}
                                  type="file"
                                  accept="image/*"
                                  className="sr-only"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      const reader = new FileReader();
                                      reader.onload = (event) => {
                                        const imageData = event.target?.result as string;
                                        setUploadedImage(imageData);
                                        toast.success("Ảnh đã tải lên! Áp dụng phong cách...");
                                        setTimeout(() => {
                                          handleApplyStyle(trend.title, trend.base_prompt);
                                        }, 500);
                                      };
                                      reader.readAsDataURL(file);
                                    }
                                  }}
                                />
                              </div>
                            ) : (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button 
                                    size="sm" 
                                    className="w-full bg-gradient-primary hover:opacity-90"
                                    onClick={() => handleApplyStyle(trend.title, trend.base_prompt)}
                                    disabled={isProcessing}
                                  >
                                    <Sparkles className="w-4 h-4 mr-2" />
                                    {t('trends.apply_button')}
                                  </Button>
                                </TooltipTrigger>
                                {isProcessing && (
                                  <TooltipContent>
                                    <p>{t('trends.custom.processing')}</p>
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            )}
                          </>
                        )}
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="custom" className="mt-6">
                {/* Comparison Result in Custom Tab with Slider */}
                {processedImage && uploadedImage && (
                  <Card className="mb-6 p-6 bg-gradient-card">
                    <h2 className="text-xl font-bold mb-4 text-center">Kết quả xử lý - Kéo thanh để so sánh</h2>
                    <div className="mb-6">
                      <ImageComparisonSlider
                        beforeImage={uploadedImage}
                        afterImage={processedImage}
                        beforeLabel="Ảnh gốc"
                        afterLabel="Đã xử lý"
                      />
                    </div>
                    <div className="flex flex-wrap gap-3 justify-center">
                      <Button 
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = processedImage;
                          link.download = `custom-style-${Date.now()}.png`;
                          link.click();
                        }}
                        className="bg-gradient-primary"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Tải về ảnh đã xử lý
                      </Button>
                      <Button 
                        onClick={() => handleApplyCustomStyle()}
                        disabled={isProcessing}
                        variant="outline"
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        Tạo lại với prompt mới
                      </Button>
                      <Button 
                        variant="outline"
                        onClick={() => {
                          setProcessedImage(null);
                          setLastUsedPrompt("");
                        }}
                      >
                        Đóng kết quả
                      </Button>
                    </div>
                  </Card>
                )}

                <div className="grid lg:grid-cols-2 gap-6">
                  {/* Reference Image Analysis */}
                  <Card className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="w-5 h-5 text-primary" />
                        <h3 className="text-lg font-bold">Ảnh tham chiếu phong cách</h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch 
                          id="auto-analyze" 
                          checked={autoAnalyze}
                          onCheckedChange={setAutoAnalyze}
                        />
                        <Label htmlFor="auto-analyze" className="text-sm cursor-pointer">
                          Tự động phân tích
                        </Label>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">
                      {autoAnalyze 
                        ? "Tự động phân tích và tạo prompt AI khi tải ảnh lên"
                        : "Tải ảnh lên, sau đó nhấn nút để phân tích thủ công"}
                    </p>
                    
                    <input
                      id="reference-input"
                      type="file"
                      accept="image/*"
                      onChange={handleReferenceImageUpload}
                      className="sr-only"
                      disabled={isAnalyzing}
                    />
                    <label htmlFor="reference-input">
                      <Button 
                        variant="outline" 
                        className="w-full mb-4 pointer-events-none" 
                        disabled={isAnalyzing}
                        asChild
                      >
                        <span className="cursor-pointer pointer-events-auto">
                          <Upload className="w-4 h-4 mr-2" />
                          {isAnalyzing ? "Đang phân tích..." : (referenceImage ? "Đổi ảnh tham chiếu" : "Tải ảnh tham chiếu")}
                        </span>
                      </Button>
                    </label>

                    {/* Loading indicator during analysis */}
                    {isAnalyzing && (
                      <div className="mb-4 p-4 bg-primary/10 border border-primary/30 rounded-lg animate-pulse">
                        <div className="flex items-center gap-3">
                          <Wand2 className="w-5 h-5 text-primary animate-spin" />
                          <div>
                            <p className="font-medium text-sm">Đang phân tích phong cách ảnh...</p>
                            <p className="text-xs text-muted-foreground">AI đang tạo prompt chi tiết</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {referenceImage && !isAnalyzing && (
                      <div className="mb-4 space-y-3">
                        <img 
                          src={referenceImage} 
                          alt="Reference" 
                          className="w-full rounded-lg border-2 border-border"
                        />
                        {analyzedPrompt && (
                          <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant="outline" className="bg-green-500/20 text-green-700 border-green-500/30">
                                ✓ Đã phân tích
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Prompt AI đã được tạo tự động từ ảnh này
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {!autoAnalyze && referenceImage && !isAnalyzing && (
                      <Button 
                        onClick={handleAnalyzeImage} 
                        disabled={!referenceImage || isAnalyzing}
                        className="w-full bg-gradient-primary"
                      >
                        <Wand2 className="w-4 h-4 mr-2" />
                        {isAnalyzing ? "Đang phân tích..." : "Phân tích phong cách"}
                      </Button>
                    )}

                    {referenceImage && analyzedPrompt && !isAnalyzing && (
                      <Button 
                        onClick={handleAnalyzeImage}
                        variant="outline"
                        className="w-full mt-2"
                        disabled={isAnalyzing}
                      >
                        <Wand2 className="w-4 h-4 mr-2" />
                        Phân tích lại
                      </Button>
                    )}
                  </Card>

                  {/* Custom Prompt */}
                  <Card className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold flex items-center gap-2">
                        <Wand2 className="w-5 h-5 text-primary" />
                        Prompt AI
                      </h3>
                      {analyzedPrompt && (
                        <Badge className="bg-primary/20 text-primary border-primary/30">
                          AI Generated
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mb-4">
                      Prompt sẽ được tạo tự động khi phân tích ảnh, hoặc bạn có thể tự nhập/chỉnh sửa
                    </p>

                    <Textarea
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      placeholder="Prompt sẽ tự động xuất hiện sau khi phân tích ảnh tham chiếu, hoặc bạn có thể nhập thủ công..."
                      rows={10}
                      className="mb-4 font-mono text-sm"
                      disabled={isAnalyzing}
                    />

                    {customPrompt && (
                      <div className="mb-4 p-3 bg-accent/10 border border-accent/30 rounded-lg">
                        <p className="text-xs font-medium mb-1">Độ dài prompt: {customPrompt.length} ký tự</p>
                        <p className="text-xs text-muted-foreground">
                          Prompt chi tiết hơn sẽ cho kết quả tốt hơn
                        </p>
                      </div>
                    )}

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button 
                          onClick={handleApplyCustomStyle}
                          disabled={(!uploadedImage && !referenceImage) || !customPrompt.trim() || isProcessing || isAnalyzing}
                          className="w-full bg-gradient-primary"
                        >
                          <Sparkles className="w-4 h-4 mr-2" />
                          Áp dụng phong cách
                        </Button>
                      </TooltipTrigger>
                      {((!uploadedImage && !referenceImage) || !customPrompt.trim() || isProcessing || isAnalyzing) && (
                        <TooltipContent>
                          <p>
                            {!uploadedImage && !referenceImage 
                              ? "Vui lòng tải ảnh gốc lên trước"
                              : !customPrompt.trim()
                              ? "Vui lòng phân tích ảnh hoặc nhập prompt"
                              : isAnalyzing
                              ? "Đang phân tích ảnh..."
                              : "Đang xử lý..."}
                          </p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="creative" className="mt-6">
                <CreativeStylesLibrary 
                  onStyleSelect={(prompt, styleId) => {
                    setCustomPrompt(prompt);
                    // Give a small delay for state to update
                    setTimeout(() => {
                      if (uploadedImage) {
                        handleApplyCustomStyle();
                      } else {
                        toast.info("Vui lòng tải lên ảnh gốc để áp dụng phong cách!");
                      }
                    }, 100);
                  }} 
                />
              </TabsContent>
            </Tabs>

            {/* Upload Section */}
            <Card className="mb-8 p-8 text-center bg-gradient-card border-2 border-dashed border-primary/30 animate-slide-up">
              <Upload className="w-12 h-12 mx-auto mb-4 text-primary" />
              <h2 className="text-2xl font-bold mb-2">{t('trends.upload.title')}</h2>
              <p className="text-muted-foreground mb-6">
                {uploadedImage ? t('trends.upload.description_uploaded') : t('trends.upload.description_empty')}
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
                    {uploadedImage ? t('trends.upload.change') : t('trends.upload.button')}
                  </span>
                </Button>
              </label>
              {uploadedImage && !processedImage && (
                <div className="mt-6">
                  <img 
                    src={uploadedImage} 
                    alt="Uploaded preview" 
                    className="max-h-48 mx-auto rounded-lg border-2 border-primary/20"
                  />
                </div>
              )}
            </Card>

        </div>
      </main>

      {/* Floating Upload Button */}
      <div className="fixed bottom-8 right-8 z-50 animate-fade-in">
        <Tooltip>
          <TooltipTrigger asChild>
            <label htmlFor="floating-upload">
              <Button
                size="lg"
                className="h-16 w-16 rounded-full shadow-2xl bg-gradient-primary hover:opacity-90 hover:scale-110 transition-all duration-300"
                asChild
              >
                <span className="cursor-pointer">
                  {uploadedImage ? (
                    <ImageIcon className="w-6 h-6" />
                  ) : (
                    <Upload className="w-6 h-6" />
                  )}
                </span>
              </Button>
            </label>
          </TooltipTrigger>
          <TooltipContent side="left">
            <p>{uploadedImage ? 'Đổi ảnh khác' : 'Tải ảnh lên'}</p>
          </TooltipContent>
        </Tooltip>
        <input
          id="floating-upload"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={handleImageUpload}
        />
      </div>

      <Dialog open={quotaDialogOpen} onOpenChange={setQuotaDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('trends.quota_dialog.title')}</DialogTitle>
            <DialogDescription>
              {t('trends.quota_dialog.description')}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
    </TooltipProvider>
  );
}