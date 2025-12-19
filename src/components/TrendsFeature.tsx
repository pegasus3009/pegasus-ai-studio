import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { Sparkles, TrendingUp, Upload, Wand2, ImageIcon, Download } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { compressImage, autoResizeIfNeeded } from "@/lib/imageUtils";
import { ImageCompressionProgress } from "@/components/ImageCompressionProgress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { z } from "zod";

interface TrendTemplate {
  id: string;
  title: string;
  description: string;
  tag: string;
  base_prompt: string;
  preview_image_url: string | null;
  custom_prompts: string[];
}

const promptSchema = z.object({
  prompt: z.string()
    .trim()
    .min(10, { message: "Prompt phải có ít nhất 10 ký tự" })
    .max(5000, { message: "Prompt không được vượt quá 5000 ký tự" })
});

export function TrendsFeature() {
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
  
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [analyzedPrompt, setAnalyzedPrompt] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [autoAnalyze, setAutoAnalyze] = useState(() => {
    return localStorage.getItem('trends_auto_analyze') !== 'false';
  });
  
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [lastUsedPrompt, setLastUsedPrompt] = useState<string>("");
  const [quotaDialogOpen, setQuotaDialogOpen] = useState(false);
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [compressionProgress, setCompressionProgress] = useState(0);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressingFileName, setCompressingFileName] = useState("");
  
  // Transform options
  const [transformMode, setTransformMode] = useState<"1" | "2">("1");
  const [promptPreview, setPromptPreview] = useState<string>("");
  const [editedPrompt, setEditedPrompt] = useState<string>("");
  const [extraPrompt, setExtraPrompt] = useState<string>("");
  const [selectedTrendForPreview, setSelectedTrendForPreview] = useState<{title: string, prompt: string, imageUrl: string | null} | null>(null);
  const [trendPreviewDialog, setTrendPreviewDialog] = useState<{open: boolean, trend: TrendTemplate | null}>({open: false, trend: null});

  useEffect(() => {
    localStorage.setItem('trends_auto_analyze', String(autoAnalyze));
  }, [autoAnalyze]);

  useEffect(() => {
    if (uploadedImage) {
      sessionStorage.setItem('trends_uploaded', uploadedImage);
    } else {
      sessionStorage.removeItem('trends_uploaded');
    }
  }, [uploadedImage]);

  useEffect(() => {
    fetchTrends();
  }, []);

  // Debug logging
  useEffect(() => {
    console.log('🔍 Debug State:', {
      selectedTrendForPreview: selectedTrendForPreview?.title || 'null',
      hasUploadedImage: !!uploadedImage,
      editedPromptLength: editedPrompt.length,
      transformMode
    });
  }, [selectedTrendForPreview, uploadedImage, editedPrompt, transformMode]);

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

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }
      try {
        const fileSizeMB = file.size / (1024 * 1024);
        if (fileSizeMB > 10) {
          setIsCompressing(true);
          setCompressingFileName(file.name);
          setCompressionProgress(0);
        }
        const imageData = await autoResizeIfNeeded(file, (progress) => {
          setCompressionProgress(progress);
        });
        setIsCompressing(false);
        setUploadedImage(imageData);
        toast.success("Ảnh đã được tải lên thành công! Chọn phong cách để áp dụng.");
      } catch (error) {
        setIsCompressing(false);
        toast.error("Không thể xử lý ảnh. Vui lòng thử lại.");
      }
    }
  };

  const buildPromptPreview = (trendPrompt: string, mode: "1" | "2") => {
    if (mode === "1") {
      return trendPrompt;
    }
    
    // Mode 2 preview - similar to what process-image will generate
    return `🔴 CRITICAL RULES FOR STYLE TRANSFER:

1. PERSON SOURCE: Extract the PERSON (face, body, identity) from IMAGE 2 (user's photo)
2. STYLE & BACKGROUND: Use the artistic style and background from IMAGE 1 (template)

TRANSFORM MODE 2 - Complete Style Transfer:
${trendPrompt}

STEP-BY-STEP INSTRUCTIONS:
1. Identify and extract the person from IMAGE 2
2. Analyze the artistic style of IMAGE 1 (colors, lighting, composition)
3. Transform the extracted person to match IMAGE 1's style
4. Place the transformed person into IMAGE 1's scene/background
5. Ensure seamless integration

✅ DOUBLE-CHECK BEFORE GENERATING:
- Person comes from IMAGE 2? ✓
- Style matches IMAGE 1? ✓
- Background from IMAGE 1? ✓`;
  };

  const handleApplyStyle = async (trendTitle: string, trendPrompt: string, previewImageUrl: string | null) => {
    if (!uploadedImage) {
      toast.error("Vui lòng tải ảnh lên trước!");
      return;
    }

    if (!previewImageUrl) {
      toast.error("Phong cách này chưa có ảnh mẫu. Vui lòng liên hệ admin.");
      return;
    }

    setIsProcessing(true);
    setSelectedStyle(trendTitle);
    setProgress(0);
    toast.info(`Đang áp dụng ${trendTitle}...`);

    try {
      setProgress(10);
      const compressedImage = await compressImage(uploadedImage, 2, 2048);
      setProgress(20);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để áp dụng phong cách");
        navigate("/auth");
        return;
      }

      setProgress(30);
      
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: compressedImage,
          referenceImage: previewImageUrl,
          operation: 'mimic-style',
          prompt: trendPrompt,
          options: {
            intensity: 100,
            transformMode: parseInt(transformMode)
          },
          language: language
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      setProgress(60);

      if (error) {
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
      } else {
        // Show error dialog for all other errors
        let friendlyMessage = "Rất tiếc, hệ thống đang gặp sự cố khi xử lý ảnh của bạn. ";
        
        if (lower.includes('timeout') || lower.includes('quá lâu') || lower.includes('timed out')) {
          friendlyMessage += "Quá trình xử lý mất quá nhiều thời gian. ";
        } else if (lower.includes('503') || lower.includes('unavailable') || lower.includes('quá tải')) {
          friendlyMessage += "Dịch vụ đang quá tải. ";
        } else if (lower.includes('network') || lower.includes('connection') || lower.includes('kết nối')) {
          friendlyMessage += "Có vấn đề về kết nối mạng. ";
        } else if (lower.includes('429') || lower.includes('rate limit')) {
          friendlyMessage += "Hệ thống đang xử lý quá nhiều yêu cầu. ";
        }
        
        friendlyMessage += "Vui lòng thử lại sau vài phút hoặc sử dụng ảnh nhỏ hơn.";
        
        setErrorMessage(friendlyMessage);
        setErrorDialogOpen(true);
      }
    } finally {
      setIsProcessing(false);
      setSelectedStyle(null);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        id="trends-file-input"
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="sr-only"
      />
      
      {!uploadedImage || processedImage ? (
        <Card className="mb-8 p-8 text-center bg-gradient-card border-2 border-dashed border-primary/30 animate-slide-up">
          <Upload className="w-12 h-12 mx-auto mb-4 text-primary" />
          <h2 className="text-2xl font-bold mb-2">{t('trends.upload.title', 'Tải ảnh lên')}</h2>
          <p className="text-muted-foreground mb-6">
            {uploadedImage 
              ? t('trends.upload.uploaded', '✓ Ảnh đã tải lên! Chọn phong cách bên dưới để áp dụng.') 
              : t('trends.upload.description_portrait', 'Vui lòng tải ảnh tham chiếu chân dung của bạn lên trước để có thể chọn và áp dụng phong cách có sẵn')}
          </p>
          <label htmlFor="trends-file-input">
            <Button size="lg" className="bg-cta hover:bg-cta/90 pointer-events-none" asChild>
              <span className="cursor-pointer pointer-events-auto">
                <Upload className="w-5 h-5 mr-2" />
                {uploadedImage ? t('trends.upload.change', 'Đổi ảnh') : t('trends.upload.button', 'Tải ảnh lên')}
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
      ) : null}

      {processedImage && uploadedImage && (
        <Card className="mb-8 p-8 bg-gradient-card animate-fade-in">
          <h2 className="text-2xl font-bold mb-6 text-center">Kết quả so sánh</h2>
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div>
              <h3 className="text-lg font-semibold mb-3 text-center">Ảnh gốc</h3>
              <img 
                src={uploadedImage} 
                alt="Original" 
                className="w-full rounded-lg border-2 border-border"
              />
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-3 text-center">Ảnh đã áp dụng phong cách</h3>
              <img 
                src={processedImage} 
                alt="Processed" 
                className="w-full rounded-lg border-2 border-primary/50"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button 
              onClick={() => {
                const link = document.createElement("a");
                link.href = processedImage;
                link.download = `pegasus-style-${Date.now()}.png`;
                link.click();
                toast.success("Đã tải ảnh về!");
              }}
              className="bg-gradient-primary"
            >
              <Download className="w-4 h-4 mr-2" />
              Tải về
            </Button>
            <Button 
              onClick={() => handleApplyStyle(selectedStyle || "Custom Style", lastUsedPrompt, null)}
              disabled={isProcessing}
              variant="outline"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              Tạo lại
            </Button>
            <Button 
              variant="outline"
              onClick={() => {
                setProcessedImage(null);
                setLastUsedPrompt("");
              }}
            >
              Chọn phong cách khác
            </Button>
          </div>
        </Card>
      )}

      {!processedImage && (
        <div className="space-y-6">
          {/* Placeholder message - guide user to select a trend */}
          {uploadedImage && !selectedTrendForPreview && (
            <Card className="p-6 bg-muted/50 border-2 border-dashed border-primary/30">
              <div className="text-center">
                <TrendingUp className="w-12 h-12 mx-auto mb-3 text-primary/50" />
                <p className="text-lg font-medium mb-2">
                  👇 Chọn một phong cách trend bên dưới
                </p>
                <p className="text-sm text-muted-foreground">
                  Sau khi chọn, bạn có thể tùy chỉnh prompt và áp dụng phong cách
                </p>
              </div>
            </Card>
          )}

          {/* Transform Controls */}
          {uploadedImage && (
            <Card className="p-6 bg-gradient-card">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-primary" />
                1. Tùy chỉnh chuyển đổi
              </h3>
              
              <div className="space-y-6">
                {/* Transform Mode Toggle */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Chế độ chuyển đổi</Label>
                  <ToggleGroup 
                    type="single" 
                    value={transformMode} 
                    onValueChange={(value) => {
                      if (value) {
                        setTransformMode(value as "1" | "2");
                        // Update prompt if trend is selected
                        if (selectedTrendForPreview) {
                          const builtPrompt = buildPromptPreview(selectedTrendForPreview.prompt, value as "1" | "2");
                          setEditedPrompt(builtPrompt);
                        }
                      }
                    }}
                    className="justify-start gap-2"
                  >
                    <ToggleGroupItem value="1" className="flex-1 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                      <div className="text-center">
                        <div className="font-semibold">Mode 1</div>
                        <div className="text-xs mt-1">Giữ nền của bạn</div>
                      </div>
                    </ToggleGroupItem>
                    <ToggleGroupItem value="2" className="flex-1 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                      <div className="text-center">
                        <div className="font-semibold">Mode 2</div>
                        <div className="text-xs mt-1">Sử dụng nền mẫu</div>
                      </div>
                    </ToggleGroupItem>
                  </ToggleGroup>
                  <p className="text-xs text-muted-foreground">
                    {transformMode === "1" 
                      ? "Giữ nguyên nền từ ảnh của bạn, chỉ thay đổi nhân vật" 
                      : "Thay thế hoàn toàn với nền từ ảnh mẫu"}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* 2. Prompt tùy chỉnh */}
          {selectedTrendForPreview && uploadedImage && (
            <Card 
              key="section-2-prompt" 
              id="section-2-prompt"
              className="p-6 bg-gradient-card border-2 border-primary/50 scroll-mt-4"
            >
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-primary" />
                2. Prompt tùy chỉnh - {selectedTrendForPreview.title}
              </h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">
                    Prompt (Mode {transformMode}):
                    <span className="text-muted-foreground ml-2">(Có thể chỉnh sửa)</span>
                  </Label>
                  <Textarea
                    value={editedPrompt}
                    onChange={(e) => setEditedPrompt(e.target.value)}
                    className="min-h-[300px] font-mono text-xs"
                    placeholder={t('trends.prompt_placeholder')}
                  />
                  <p className="text-xs text-muted-foreground">
                    {editedPrompt.length}/5000 ký tự
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* 3. Ghi chú prompt thêm (optional) */}
          {selectedTrendForPreview && uploadedImage && (
            <Card 
              key="section-3-extra" 
              className="p-6 bg-gradient-card"
            >
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-primary" />
                3. Ghi chú prompt thêm (Tùy chọn)
              </h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">
                    Thêm ghi chú vào cuối prompt:
                  </Label>
                  <Textarea
                    value={extraPrompt}
                    onChange={(e) => setExtraPrompt(e.target.value)}
                    className="min-h-[100px] text-sm"
                    placeholder={t('trends.extra_prompt_placeholder')}
                  />
                  <p className="text-xs text-muted-foreground">
                    {extraPrompt.length}/1000 ký tự - Sẽ được thêm vào cuối prompt chính
                  </p>
                </div>
                
                <div className="flex gap-2 justify-end">
                  <Button
                    onClick={() => {
                      setSelectedTrendForPreview(null);
                      setEditedPrompt("");
                      setExtraPrompt("");
                    }}
                    variant="outline"
                    size="sm"
                  >
                    Hủy
                  </Button>
                  <Button
                    onClick={() => {
                      try {
                        // Combine edited prompt with extra prompt
                        const finalPrompt = extraPrompt.trim() 
                          ? `${editedPrompt}\n\n📝 GHI CHÚ THÊM:\n${extraPrompt}`
                          : editedPrompt;
                        
                        promptSchema.parse({ prompt: finalPrompt });
                        handleApplyStyle(
                          selectedTrendForPreview.title,
                          finalPrompt,
                          selectedTrendForPreview.imageUrl
                        );
                      } catch (error) {
                        if (error instanceof z.ZodError) {
                          toast.error(error.errors[0].message);
                        }
                      }
                    }}
                    disabled={isProcessing}
                    className="bg-gradient-primary"
                    size="sm"
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    Áp dụng phong cách
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {uploadedImage && (
            <>
              {loadingTrends ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[...Array(6)].map((_, i) => (
                    <Card key={i} className="p-4 animate-pulse">
                      <div className="aspect-video bg-muted rounded-lg mb-3" />
                      <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                      <div className="h-3 bg-muted rounded w-full" />
                    </Card>
                  ))}
                </div>
              ) : trends.length > 0 ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {trends.map((trend) => (
                    <Card 
                      key={trend.id}
                      className={`group cursor-pointer overflow-hidden hover:shadow-xl transition-all hover:scale-105 animate-fade-in ${
                        selectedTrendForPreview?.title === trend.title 
                          ? 'ring-2 ring-primary shadow-lg' 
                          : ''
                      }`}
                      onClick={() => setTrendPreviewDialog({open: true, trend})}
                    >
                      {trend.preview_image_url && (
                        <div className="aspect-video overflow-hidden">
                          <img 
                            src={trend.preview_image_url} 
                            alt={trend.title}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                          />
                        </div>
                      )}
                      <div className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold">{tDynamic('trend_template', trend.id, 'title', trend.title)}</h3>
                          {trend.tag && (
                            <Badge variant="secondary" className="text-xs">
                              {trend.tag}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {tDynamic('trend_template', trend.id, 'description', trend.description)}
                        </p>
                        {isProcessing && selectedStyle === trend.title && (
                          <div className="mt-3">
                            <Progress value={progress} className="h-1" />
                            <p className="text-xs text-center mt-1 text-muted-foreground">
                              {Math.round(progress)}%
                            </p>
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card className="p-8 text-center">
                  <Sparkles className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
                  <p className="text-muted-foreground">Chưa có phong cách trend nào. Vui lòng thử lại sau!</p>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      <Dialog open={quotaDialogOpen} onOpenChange={setQuotaDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thông báo</DialogTitle>
            <DialogDescription>
              Đã hết quota hôm nay. Hãy mua thêm quota hoặc nâng cấp Premium!
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <Dialog open={errorDialogOpen} onOpenChange={setErrorDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>⚠️ Lỗi xử lý ảnh</DialogTitle>
            <DialogDescription className="space-y-3 pt-2">
              <p className="text-foreground">{errorMessage}</p>
              <p className="text-sm text-muted-foreground">
                Nếu lỗi vẫn tiếp diễn, vui lòng thử:
              </p>
              <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
                <li>Sử dụng ảnh có kích thước nhỏ hơn</li>
                <li>Chọn phong cách đơn giản hơn</li>
                <li>Thử lại vào thời điểm khác trong ngày</li>
              </ul>
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button onClick={() => setErrorDialogOpen(false)}>
              Đã hiểu
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Image Compression Progress */}
      <Dialog open={isCompressing} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md">
          <ImageCompressionProgress 
            progress={compressionProgress} 
            fileName={compressingFileName}
          />
        </DialogContent>
      </Dialog>

      {/* Trend Preview Dialog */}
      <Dialog open={trendPreviewDialog.open} onOpenChange={(open) => setTrendPreviewDialog({open, trend: open ? trendPreviewDialog.trend : null})}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              {trendPreviewDialog.trend && tDynamic('trend_template', trendPreviewDialog.trend.id, 'title', trendPreviewDialog.trend.title)}
            </DialogTitle>
            <DialogDescription>
              {trendPreviewDialog.trend && tDynamic('trend_template', trendPreviewDialog.trend.id, 'description', trendPreviewDialog.trend.description)}
            </DialogDescription>
          </DialogHeader>
          
          {trendPreviewDialog.trend?.preview_image_url && (
            <div className="mt-4">
              <img 
                src={trendPreviewDialog.trend.preview_image_url} 
                alt={trendPreviewDialog.trend.title}
                className="w-full h-auto rounded-lg border border-border"
              />
            </div>
          )}
          
          {trendPreviewDialog.trend?.tag && (
            <div className="mt-4">
              <Badge variant="secondary">{trendPreviewDialog.trend.tag}</Badge>
            </div>
          )}
          
          <div className="flex gap-3 mt-6 justify-end">
            <Button 
              variant="outline" 
              onClick={() => setTrendPreviewDialog({open: false, trend: null})}
            >
              Đóng
            </Button>
            <Button 
              className="bg-gradient-primary"
              onClick={() => {
                if (trendPreviewDialog.trend) {
                  const trend = trendPreviewDialog.trend;
                  const trendInfo = {
                    title: trend.title,
                    prompt: trend.base_prompt,
                    imageUrl: trend.preview_image_url
                  };
                  setSelectedTrendForPreview(trendInfo);
                  const builtPrompt = buildPromptPreview(trend.base_prompt, transformMode);
                  setEditedPrompt(builtPrompt);
                  setTrendPreviewDialog({open: false, trend: null});
                  
                  // Scroll to Section 2 after a short delay
                  setTimeout(() => {
                    const promptSection = document.getElementById('section-2-prompt');
                    if (promptSection) {
                      promptSection.scrollIntoView({ 
                        behavior: 'smooth', 
                        block: 'start' 
                      });
                    }
                  }, 100);
                }
              }}
            >
              <Sparkles className="w-4 h-4 mr-2" />
              Chọn mẫu này
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
