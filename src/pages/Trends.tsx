import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { Sparkles, TrendingUp, Upload, ImageIcon, Loader2, Crown } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { compressImage, autoResizeIfNeeded } from "@/lib/imageUtils";
import { ImageCompressionProgress } from "@/components/ImageCompressionProgress";
import { ProcessingProgress } from "@/components/ProcessingProgress";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { CreativeStylesLibrary } from "@/components/CreativeStylesLibrary";

interface CustomPromptOption {
  prompt: string;
  transformMode?: 1 | 2 | 3;
  intensity?: number;
  operation?: 'apply-style' | 'mimic-style';
  options?: any;
}

interface TrendTemplate {
  id: string;
  title: string;
  description: string;
  tag: string;
  base_prompt: string;
  preview_image_url: string | null;
  custom_prompts: CustomPromptOption[];
  is_vip: boolean;
}

export default function Trends() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, tDynamic, language } = useLanguage();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(() => {
    return sessionStorage.getItem('trends_uploaded') || null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [compressionProgress, setCompressionProgress] = useState(0);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressingFileName, setCompressingFileName] = useState("");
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
  
  // Creative style states (from library selection)
  const [creativeStyleId, setCreativeStyleId] = useState<string | null>(null);
  const [creativeStyleName, setCreativeStyleName] = useState<string>("");
  const [creativeReferenceUrl, setCreativeReferenceUrl] = useState<string | null>(null);
  const [creativeStylePrompt, setCreativeStylePrompt] = useState("");
  const [creativeExtraPrompt, setCreativeExtraPrompt] = useState("");
  const [creativeTransformMode, setCreativeTransformMode] = useState<1 | 2>(2);
  
  // Result states
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [lastUsedPrompt, setLastUsedPrompt] = useState<string>("");
  const [lastUsedTrendId, setLastUsedTrendId] = useState<string | null>(null);
  const [lastUsedStyleId, setLastUsedStyleId] = useState<string | null>(null);
  const [quotaDialogOpen, setQuotaDialogOpen] = useState(false);
  
  // Preset trends preview states
  const [selectedTrendForPreview, setSelectedTrendForPreview] = useState<{
    id: string;
    title: string;
    base_prompt: string;
    custom_prompts: CustomPromptOption[];
  } | null>(null);
  const [editedPrompt, setEditedPrompt] = useState("");
  const [extraPrompt, setExtraPrompt] = useState("");
  const [selectedCustomOption, setSelectedCustomOption] = useState<CustomPromptOption | null>(null);
  const [lastUsedCustomOptions, setLastUsedCustomOptions] = useState<{
    transformMode?: 1 | 2 | 3;
    intensity?: number;
    operation?: 'apply-style' | 'mimic-style';
  } | undefined>(undefined);
  
  // Transform options - set default to mode 1
  const transformMode = "1";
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

  // Debug logging
  useEffect(() => {
    console.log('🔍 Debug State (Presets):', {
      selectedTrendForPreview: selectedTrendForPreview?.title || 'null',
      hasUploadedImage: !!uploadedImage,
      editedPromptLength: editedPrompt.length,
      transformMode
    });
  }, [selectedTrendForPreview, uploadedImage, editedPrompt, transformMode]);

  useEffect(() => {
    if (!user) {
      toast.error("Please sign in to apply trend styles");
      navigate("/auth");
    } else {
      fetchTrends();
      checkUserStatus();
    }
  }, [user, navigate]);

  const checkUserStatus = async () => {
    if (!user) return;

    // Check admin status
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();
    
    setIsAdmin(!!roleData);

    // Check premium status
    const { data: subData } = await supabase
      .from('subscriptions')
      .select('plan, status')
      .eq('user_id', user.id)
      .maybeSingle();
    
    setIsPremium(subData?.plan !== 'free' && subData?.status === 'active');
  };

  const fetchTrends = async () => {
    let query = supabase
      .from("trend_templates")
      .select("id, title, description, tag, base_prompt, preview_image_url, custom_prompts, is_vip")
      .eq("is_active", true)
      .order("display_order", { ascending: true });

    // Filter out VIP trends for non-premium/non-admin users
    if (!isAdmin && !isPremium) {
      query = query.eq("is_vip", false);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error fetching trends:", error);
    } else {
      const formattedData = (data || []).map(trend => {
        let customPrompts: CustomPromptOption[] = [];
        if (Array.isArray(trend.custom_prompts)) {
          customPrompts = (trend.custom_prompts as any[]).map(p => {
            if (typeof p === 'string') {
              return { prompt: p, transformMode: 1 as 1 | 2 | 3, intensity: 70, operation: 'apply-style' as const };
            }
            return p as CustomPromptOption;
          });
        }
        return {
          ...trend,
          custom_prompts: customPrompts
        };
      });
      setTrends(formattedData);
    }
    setLoadingTrends(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error(t('trends.errors.invalid_format', 'Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.'));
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
        toast.success(t('trends.upload.success', 'Ảnh đã được tải lên thành công! Chọn phong cách để áp dụng.'));
      } catch (error) {
        setIsCompressing(false);
        toast.error(t('trends.errors.process_failed', 'Không thể xử lý ảnh. Vui lòng thử lại.'));
      }
    }
  };

  const handleApplyStyle = async (
    trendTitle: string, 
    trendPrompt: string, 
    previewImageUrl: string | null, 
    imageData?: string,
    trendId?: string,
    styleId?: string,
    customOptions?: {
      transformMode?: 1 | 2 | 3;
      intensity?: number;
      operation?: 'apply-style' | 'mimic-style';
    }
  ) => {
    const imageToUse = imageData || uploadedImage;
    if (!imageToUse) {
      toast.error(t('trends.errors.upload_first', 'Vui lòng tải ảnh lên trước!'));
      return;
    }

    // Clear previous result before starting
    setProcessedImage(null);
    setIsProcessing(true);
    setSelectedStyle(trendTitle);
    setProgress(0);
    toast.info(t('trends.applying.processing', `Đang áp dụng ${trendTitle}...`));

    try {
      // Compress image before sending to AI
      setProgress(10);
      const compressedImage = await compressImage(imageToUse, 2, 2048);
      setProgress(20);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để áp dụng phong cách");
        navigate("/auth");
        return;
      }

      // Use custom options if provided, otherwise use defaults
      const finalTransformMode = customOptions?.transformMode || 1;
      const finalIntensity = customOptions?.intensity || 70;
      const finalOperation = customOptions?.operation || 'apply-style';

      // Clean prompt: Remove any "IMAGE 1", "IMAGE 2" references that confuse the AI
      // These references are meant for multi-image prompts but we only send one image
      let cleanedPrompt = trendPrompt
        .replace(/IMAGE\s+2/gi, 'the image')
        .replace(/IMAGE\s+1/gi, 'this image')
        .replace(/image\s+2/gi, 'the image')
        .replace(/image\s+1/gi, 'this image');

      console.log('Calling process-image with:', { 
        operation: finalOperation, 
        transformMode: finalTransformMode,
        intensity: finalIntensity,
        promptCleaned: cleanedPrompt !== trendPrompt
      });
      setProgress(30);
      
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: compressedImage,
          operation: finalOperation,
          prompt: cleanedPrompt,
          options: {
            transformMode: finalTransformMode,
            intensity: finalIntensity
          },
          language: language
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      setProgress(60);
      console.log('Response received:', { hasData: !!data, hasError: !!error, data });

      if (error) {
        console.error('Edge function error:', error);
        throw new Error(error.message || t('trends.errors.processing_failed', 'Xử lý ảnh thất bại'));
      }

      if (!data) {
        throw new Error(t('trends.errors.no_response', 'Không nhận được phản hồi từ server'));
      }

      if (data.error) {
        throw new Error(data.error);
      }

      setProgress(90);

      if (data.processedImageUrl) {
        // Validate image data before setting state
        if (typeof data.processedImageUrl !== 'string' || data.processedImageUrl.length === 0) {
          throw new Error(t('trends.errors.invalid_data', 'Dữ liệu ảnh không hợp lệ'));
        }

        // Safely update state
        try {
          setProgress(95);
          setProcessedImage(data.processedImageUrl);
          setLastUsedPrompt(trendPrompt);
          setLastUsedTrendId(trendId || null);
          setLastUsedStyleId(styleId || null);
          setLastUsedCustomOptions(customOptions); // Save custom options for regeneration
          setProgress(100);
          
          // Track usage after successful processing
          if (trendId) {
            // Track trend template usage
            await supabase.rpc('increment_trend_usage', { trend_id: trendId });
          } else if (styleId && user) {
            // Track creative style usage
            await supabase.rpc('track_creative_style_usage', { 
              p_style_id: styleId,
              p_user_id: user.id
            });
          }
          
          // Show success message with remaining quota for free users
          if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
            toast.success(t('trends.success.with_quota', `Áp dụng phong cách thành công! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`));
          } else if (data.isPremium) {
            toast.success(t('trends.success.premium', 'Áp dụng phong cách thành công! (Premium - Không giới hạn)'));
          } else {
            toast.success(t('trends.success.general', 'Áp dụng phong cách thành công!'));
          }
        } catch (stateError: any) {
          console.error('Error updating state:', stateError);
          throw new Error(t('trends.errors.display_failed', 'Lỗi hiển thị ảnh. Vui lòng thử lại.'));
        }
      } else {
        throw new Error(t('trends.errors.no_processed', 'Không nhận được ảnh đã xử lý'));
      }
    } catch (error: any) {
      console.error('Style application error:', error);
      setProgress(0);
      
      const errorMsg = error?.message || String(error);
      const lower = errorMsg.toLowerCase();
      
      // Handle specific error cases
      if (lower.includes('network') || lower.includes('connection')) {
        toast.error(t('trends.errors.network', 'Mất kết nối mạng. Vui lòng kiểm tra kết nối và thử lại.'));
      } else if (lower.includes('quota') || lower.includes('hết quota')) {
        setQuotaDialogOpen(true);
      } else if (lower.includes('giới hạn') && lower.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else if (lower.includes('rate limit') || lower.includes('429')) {
        toast.error(t('trends.errors.rate_limit', 'Đã vượt quá giới hạn AI. Vui lòng thử lại sau.'));
      } else if (lower.includes('credits') || lower.includes('402')) {
        toast.error(t('trends.errors.quota_limit', 'Hết credit AI. Vui lòng nâng cấp gói Premium.'));
      } else if (lower.includes('timeout')) {
        toast.error(t('trends.errors.timeout', 'Xử lý ảnh quá lâu. Vui lòng thử lại với ảnh nhỏ hơn.'));
      } else {
        toast.error(errorMsg || t('trends.errors.apply_failed', 'Không thể áp dụng phong cách. Vui lòng thử lại.'));
      }
    } finally {
      setIsProcessing(false);
      setSelectedStyle(null);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleAnalyzeImage = async () => {
    if (!referenceImage) {
      toast.error(t('trends.errors.reference_required', 'Vui lòng tải ảnh tham chiếu lên!'));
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
        setAnalyzedPrompt(data.prompt);
        setCustomPrompt(data.prompt);
        toast.success("Đã phân tích ảnh thành công!");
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
      toast.error(t('trends.errors.upload_any', 'Vui lòng tải ảnh lên (phần trên hoặc ảnh tham chiếu)!'));
      return;
    }

    if (!customPrompt.trim()) {
      toast.error(t('trends.errors.prompt_or_analyze', 'Vui lòng nhập hoặc phân tích prompt!'));
      return;
    }

    // Temporarily set uploaded image if using reference
    if (!uploadedImage && referenceImage) {
      setUploadedImage(referenceImage);
    }

    await handleApplyStyle("Custom Style", customPrompt, null);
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
          toast.success(t('trends.reference.uploaded', 'Ảnh tham chiếu đã được tải lên!'));
          return;
        }
        
        toast.success(t('trends.reference.analyzing', 'Ảnh tham chiếu đã được tải lên! Đang phân tích...'));
        setIsAnalyzing(true);
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            toast.error(t('trends.errors.login_required', 'Vui lòng đăng nhập'));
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
            setAnalyzedPrompt(data.prompt);
            setCustomPrompt(data.prompt);
            toast.success("Đã phân tích ảnh thành công!");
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

            {/* Tabs for Preset and Creative Styles */}
            <Tabs defaultValue="creative" className="mb-8">
              <TabsList className="grid w-full max-w-3xl mx-auto grid-cols-2 h-auto p-2 bg-gradient-to-r from-muted/50 via-muted to-muted/50 backdrop-blur-sm border-2 border-border/50 shadow-xl">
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
                  value="creative"
                  className="relative h-14 text-base font-semibold data-[state=active]:bg-gradient-to-br data-[state=active]:from-[hsl(var(--feature-trends))] data-[state=active]:to-[hsl(var(--feature-trends))]/80 data-[state=active]:text-primary-foreground data-[state=active]:shadow-lg hover:shadow-md transition-all duration-300 data-[state=active]:scale-105 group"
                >
                  <div className="absolute inset-0 bg-[hsl(var(--feature-trends))]/10 rounded-md opacity-0 group-hover:opacity-100 transition-opacity" />
                  <TrendingUp className="w-5 h-5 mr-2 relative z-10" />
                  <span className="relative z-10">{t('trends.tabs.creative', 'Creative')}</span>
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-1 bg-[hsl(var(--feature-trends))] rounded-full group-data-[state=active]:w-3/4 transition-all duration-300" />
                </TabsTrigger>
              </TabsList>

              <TabsContent value="presets" className="mt-6 space-y-6">
                {/* Upload Image Section - Always visible first */}
                {!uploadedImage && (
                  <Card className="p-8 bg-gradient-card border-2 border-dashed border-primary/30 hover:border-primary/50 transition-all">
                    <div className="text-center space-y-4">
                      <div className="flex justify-center">
                        <div className="p-4 rounded-full bg-primary/10">
                          <Upload className="w-12 h-12 text-primary" />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-xl font-bold mb-2">{t('trends.upload_first.title', 'Bước 1: Tải ảnh lên')}</h3>
                        <p className="text-muted-foreground mb-4">
                          {t('trends.upload_first.description', 'Vui lòng tải ảnh lên trước để có thể chọn và áp dụng phong cách có sẵn')}
                        </p>
                      </div>
                      <label htmlFor="main-upload">
                        <Button 
                          size="lg"
                          className="bg-gradient-primary hover:opacity-90 gap-2 cursor-pointer"
                          asChild
                        >
                          <span>
                            <Upload className="w-5 h-5" />
                            {t('trends.upload_first.button', 'Chọn ảnh để bắt đầu')}
                          </span>
                        </Button>
                      </label>
                      <input
                        id="main-upload"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={handleImageUpload}
                      />
                    </div>
                  </Card>
                )}

                {/* Show uploaded image preview */}
                {uploadedImage && !processedImage && (
                  <Card className="p-6 bg-gradient-card">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold">{t('trends.uploaded.title', 'Ảnh đã tải lên')}</h3>
                      <label htmlFor="change-upload">
                        <Button variant="outline" size="sm" className="gap-2" asChild>
                          <span className="cursor-pointer">
                            <ImageIcon className="w-4 h-4" />
                            {t('trends.uploaded.change', 'Đổi ảnh')}
                          </span>
                        </Button>
                      </label>
                      <input
                        id="change-upload"
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={handleImageUpload}
                      />
                    </div>
                    <div className="max-w-md mx-auto">
                      <img 
                        src={uploadedImage} 
                        alt="Uploaded" 
                        className="w-full rounded-lg shadow-lg"
                      />
                    </div>
                  </Card>
                )}

                {/* Results Display - Side by Side */}
                {(processedImage || isProcessing) && uploadedImage && (
                  <Card className="p-8 bg-gradient-card animate-slide-up">
                    <h2 className="text-2xl font-bold mb-6 text-center">
                      {isProcessing ? 'Đang xử lý...' : 'Kết quả so sánh'}
                    </h2>
                    
                    {/* Progress bar when processing */}
                    {isProcessing && (
                      <div className="mb-6">
                        <ProcessingProgress 
                          isProcessing={true} 
                          onProgressUpdate={setProgress} 
                          estimatedTime="30-60 giây"
                        />
                      </div>
                    )}
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      {/* Original Image */}
                      <div className="space-y-2">
                        <h3 className="text-center font-semibold text-lg">Ảnh gốc</h3>
                        <div className="rounded-lg overflow-hidden border-2 border-border">
                          <img 
                            src={uploadedImage} 
                            alt="Ảnh gốc" 
                            className="w-full h-auto"
                          />
                        </div>
                      </div>
                      
                      {/* Processed Image or Skeleton */}
                      <div className="space-y-2">
                        <h3 className="text-center font-semibold text-lg">
                          {isProcessing ? 'Đang áp dụng phong cách...' : 'Đã áp dụng phong cách'}
                        </h3>
                        <div className="rounded-lg overflow-hidden border-2 border-primary">
                          {isProcessing ? (
                            <div className="relative w-full" style={{ aspectRatio: '1/1' }}>
                              <Skeleton className="absolute inset-0 w-full h-full" />
                              <div className="absolute inset-0 flex items-center justify-center z-10">
                                <div className="text-center space-y-3 p-6">
                                  <div className="w-16 h-16 mx-auto">
                                    <img 
                                      src="/pegasus-logo.jpg" 
                                      alt="Processing" 
                                      className="w-full h-full object-contain animate-spin-slow opacity-80"
                                    />
                                  </div>
                                  <p className="text-sm text-foreground/80 font-medium">
                                    {selectedStyle}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ) : processedImage ? (
                            <img 
                              src={processedImage} 
                              alt="Đã xử lý" 
                              className="w-full h-auto"
                            />
                          ) : null}
                        </div>
                      </div>
                    </div>
                    
                    {/* Action buttons - only show when processing is complete */}
                    {!isProcessing && processedImage && (
                      <div className="flex flex-wrap gap-3 justify-center">
                        <Button 
                          onClick={() => handleApplyStyle(
                            selectedStyle || "Custom Style", 
                            lastUsedPrompt, 
                            null,
                            undefined,
                            lastUsedTrendId || undefined,
                            lastUsedStyleId || undefined,
                            lastUsedCustomOptions
                          )}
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
                    )}
                  </Card>
                )}

                {/* Placeholder message - guide user to select a trend */}
                {uploadedImage && !selectedTrendForPreview && !processedImage && (
                  <Card className="p-6 bg-muted/50 border-2 border-dashed border-primary/30 mb-6 animate-slide-up">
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

                {/* Section 2 - Prompt tùy chỉnh */}
                {selectedTrendForPreview && uploadedImage && !processedImage && (
                  <Card 
                    key="section-2-prompt" 
                    id="section-2-prompt"
                    className="p-6 bg-gradient-card border-2 border-primary/50 mb-6 animate-slide-up scroll-mt-4"
                  >
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                      <ImageIcon className="w-5 h-5 text-primary" />
                      2. Prompt tùy chỉnh - {selectedTrendForPreview.title}
                    </h3>
                    
                    {/* Custom prompt options */}
                    {selectedTrendForPreview.custom_prompts && selectedTrendForPreview.custom_prompts.length > 0 && (
                      <div className="mb-4 space-y-3">
                        <p className="text-sm font-medium mb-2">Chọn phiên bản prompt:</p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant={!selectedCustomOption ? "default" : "outline"}
                            size="sm"
                            onClick={() => {
                              setSelectedCustomOption(null);
                              setEditedPrompt(tDynamic('trend_template', selectedTrendForPreview.id, 'base_prompt', selectedTrendForPreview.base_prompt));
                            }}
                          >
                            Prompt gốc (Mode 1)
                          </Button>
                          {selectedTrendForPreview.custom_prompts.map((customPrompt, index) => {
                            const translatedPrompt = tDynamic('trend_template', selectedTrendForPreview.id, `custom_prompt_${index}`, customPrompt.prompt);
                            return (
                              <Button
                                key={index}
                                variant={selectedCustomOption === customPrompt ? "default" : "outline"}
                                size="sm"
                                onClick={() => {
                                  setSelectedCustomOption(customPrompt);
                                  setEditedPrompt(translatedPrompt);
                                }}
                              >
                                Option {index + 1} (Mode {customPrompt.transformMode || 1})
                              </Button>
                            );
                          })}
                        </div>
                        
                        {/* Show selected option details */}
                        {selectedCustomOption && (
                          <div className="p-3 bg-muted/50 rounded-md border border-border">
                            <p className="text-sm font-semibold mb-1">{t('trends.prompt.algorithm_selected', 'Thuật toán đã chọn:')}</p>
                            <div className="flex flex-wrap gap-3 text-xs">
                              <Badge variant="secondary">
                                Transform Mode: {selectedCustomOption.transformMode}
                              </Badge>
                              <Badge variant="secondary">
                                Intensity: {selectedCustomOption.intensity}%
                              </Badge>
                              <Badge variant="secondary">
                                Operation: {selectedCustomOption.operation}
                              </Badge>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    
                    <Textarea
                      value={editedPrompt}
                      onChange={(e) => setEditedPrompt(e.target.value)}
                      className="min-h-[150px] mb-4 font-mono text-sm"
                      placeholder={t('trends.prompt.edit_placeholder', 'Chỉnh sửa prompt tại đây...')}
                    />
                    <p className="text-xs text-muted-foreground mb-4">
                      {t('trends.prompt.edit_hint', '💡 Bạn có thể chỉnh sửa prompt để điều chỉnh phong cách theo ý muốn')}
                    </p>
                  </Card>
                )}

                {/* Section 3 - Ghi chú prompt thêm (optional) */}
                {selectedTrendForPreview && uploadedImage && !processedImage && (
                  <Card 
                    key="section-3-extra" 
                    className="p-6 bg-gradient-card mb-6 animate-slide-up"
                  >
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-primary" />
                      {t('trends.prompt.extra_notes_title', '3. Ghi chú prompt thêm (Tùy chọn)')}
                    </h3>
                    <Textarea
                      value={extraPrompt}
                      onChange={(e) => setExtraPrompt(e.target.value)}
                      className="min-h-[100px] mb-4"
                      placeholder={t('trends.prompt.extra_notes_placeholder', 'Thêm ghi chú hoặc yêu cầu đặc biệt (tùy chọn)...')}
                    />
                    <p className="text-xs text-muted-foreground mb-4">
                      {t('trends.prompt.extra_notes_hint', '✨ Thêm các chi tiết bổ sung như: màu sắc, ánh sáng, góc chụp, v.v.')}
                    </p>
                    <Button 
                      onClick={() => {
                        if (!editedPrompt.trim()) {
                          toast.error(t('trends.errors.prompt_required', 'Vui lòng nhập prompt!'));
                          return;
                        }
                        const finalPrompt = extraPrompt.trim() 
                          ? `${editedPrompt}\n\n${extraPrompt}` 
                          : editedPrompt;
                        
                        // Use custom options if an option is selected
                        const customOptions = selectedCustomOption ? {
                          transformMode: selectedCustomOption.transformMode,
                          intensity: selectedCustomOption.intensity,
                          operation: selectedCustomOption.operation
                        } : undefined;
                        
                        handleApplyStyle(
                          selectedTrendForPreview.title, 
                          finalPrompt, 
                          null,
                          undefined,
                          selectedTrendForPreview.id,
                          undefined,
                          customOptions
                        );
                      }}
                      disabled={isProcessing}
                      className="w-full bg-gradient-primary hover:opacity-90 gap-2"
                      size="lg"
                    >
                      <Sparkles className="w-5 h-5" />
                      Áp dụng phong cách với prompt đã tùy chỉnh
                    </Button>
                  </Card>
                )}

                {/* Section title when image is uploaded */}
                {uploadedImage && !processedImage && (
                  <div className="text-center mb-6">
                    <h3 className="text-2xl font-bold mb-2">
                      {selectedTrendForPreview ? 'Hoặc chọn phong cách khác' : t('trends.select_style.title', 'Bước 2: Chọn phong cách')}
                    </h3>
                    <p className="text-muted-foreground">
                      {t('trends.select_style.description', 'Chọn một phong cách bên dưới để áp dụng vào ảnh của bạn')}
                    </p>
                  </div>
                )}

                {/* Trends Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                        className={`group border-border transition-all duration-300 animate-slide-up p-6 ${
                          !uploadedImage 
                            ? 'opacity-50 cursor-not-allowed' 
                            : isProcessing 
                            ? 'opacity-60 cursor-not-allowed'
                            : 'hover:border-primary/50 hover:shadow-lg cursor-pointer'
                        } ${
                          selectedTrendForPreview?.title === trend.title 
                            ? 'ring-2 ring-primary shadow-lg' 
                            : ''
                        }`}
                        style={{ animationDelay: `${index * 100}ms` }}
                        onClick={() => {
                          if (uploadedImage && !isProcessing) {
                            const trendInfo = {
                              id: trend.id,
                              title: trend.title,
                              base_prompt: trend.base_prompt,
                              custom_prompts: trend.custom_prompts || [],
                            };
                            setSelectedTrendForPreview(trendInfo);
                            
                            // Default to Option 2 if available (index 1), otherwise use base prompt
                            if (trend.custom_prompts && trend.custom_prompts.length >= 2 && trend.custom_prompts[1].prompt) {
                              setSelectedCustomOption(trend.custom_prompts[1]); // Option 2
                              const translatedPrompt = tDynamic('trend_template', trend.id, 'custom_prompt_1', trend.custom_prompts[1].prompt);
                              setEditedPrompt(translatedPrompt);
                            } else {
                              setSelectedCustomOption(null);
                              const translatedBasePrompt = tDynamic('trend_template', trend.id, 'base_prompt', trend.base_prompt);
                              setEditedPrompt(translatedBasePrompt);
                            }
                            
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
                         <TooltipProvider>
                           {trend.preview_image_url && (
                             <Tooltip>
                               <TooltipTrigger asChild>
                                 <div className="mb-4 overflow-hidden rounded-lg relative cursor-help">
                                   <img 
                                     src={trend.preview_image_url} 
                                     alt={trend.title}
                                     className={`w-full h-40 object-cover transition-transform duration-300 ${
                                       uploadedImage && !isProcessing ? 'group-hover:scale-105' : ''
                                     }`}
                                   />
                                 </div>
                               </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-xs">
                                  <div className="space-y-1">
                                    <p className="font-semibold">{tDynamic('trend_template', trend.id, 'title', trend.title)}</p>
                                    <p className="text-sm text-muted-foreground">{tDynamic('trend_template', trend.id, 'description', trend.description)}</p>
                                    {trend.custom_prompts && trend.custom_prompts.length > 0 && (
                                      <p className="text-xs text-primary mt-2">
                                        {trend.custom_prompts.length} biến thể có sẵn
                                      </p>
                                    )}
                                  </div>
                                </TooltipContent>
                             </Tooltip>
                           )}
                          <div className="flex items-start justify-between mb-3">
                           <div>
                             <div className="flex items-center gap-2 mb-2">
                               <Badge className="bg-primary/90 text-primary-foreground">
                                 {tDynamic('trend_template', trend.id, 'tag', trend.tag)}
                               </Badge>
                               {trend.is_vip && (
                                 <Badge className="bg-gradient-primary text-primary-foreground">
                                   <Crown className="w-3 h-3 mr-1" />
                                   VIP
                                 </Badge>
                               )}
                             </div>
                             <h3 className="font-bold text-lg mb-2">{tDynamic('trend_template', trend.id, 'title', trend.title)}</h3>
                           </div>
                         </div>
                         <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{tDynamic('trend_template', trend.id, 'description', trend.description)}</p>
                        
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button 
                              size="sm" 
                              className="w-full bg-gradient-primary hover:opacity-90 gap-2"
                              onClick={(e) => {
                                e.stopPropagation(); // Prevent card click
                                if (uploadedImage) {
                                  handleApplyStyle(
                                    trend.title, 
                                    trend.base_prompt, 
                                    null,
                                    undefined,
                                    trend.id
                                  );
                                }
                              }}
                              disabled={!uploadedImage || isProcessing}
                            >
                              <Sparkles className="w-4 h-4" />
                              {!uploadedImage 
                                ? t('trends.upload_required', 'Tải ảnh trước') 
                                : isProcessing && selectedStyle === trend.title
                                ? 'Đang xử lý...'
                                : 'Áp dụng ngay'
                              }
                            </Button>
                          </TooltipTrigger>
                          {!uploadedImage && (
                            <TooltipContent>
                              <p>{t('trends.upload_first_hint', 'Vui lòng tải ảnh lên trước')}</p>
                            </TooltipContent>
                          )}
                          {isProcessing && (
                            <TooltipContent>
                              <p>{t('trends.custom.processing')}</p>
                             </TooltipContent>
                           )}
                         </Tooltip>
                         </TooltipProvider>
                       </Card>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="creative" className="mt-6 space-y-6">
                {/* Creative Library */}
                <div className="mb-6">
                  <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    1. Chọn phong cách từ thư viện
                  </h3>
                  <CreativeStylesLibrary 
                    onStyleSelect={(prompt, styleId, referenceImage, styleName) => {
                      setCreativeStyleId(styleId);
                      setCreativeStyleName(styleName);
                      setCreativeReferenceUrl(referenceImage);
                      setCreativeStylePrompt(prompt);
                      setCreativeExtraPrompt("");
                      setProcessedImage(null); // Reset result when selecting new style
                      toast.success(`Đã chọn phong cách: ${styleName}`);
                      
                      // Scroll to mode selection
                      setTimeout(() => {
                        const modeSection = document.getElementById('creative-mode-section');
                        if (modeSection) {
                          modeSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                      }, 100);
                    }} 
                  />
                </div>

                {/* Mode Selection - Show when style is selected AND user is admin or premium */}
                {creativeStyleId && !processedImage && (isAdmin || isPremium) && (
                  <Card id="creative-mode-section" className="p-6 bg-gradient-card border-2 border-primary/50">
                    <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-primary" />
                      2. Chọn chế độ Transform
                      <Badge variant="secondary" className="ml-2">Premium</Badge>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <Button
                        variant={creativeTransformMode === 1 ? "default" : "outline"}
                        className="h-auto p-6 flex flex-col items-start gap-2 text-left"
                        onClick={() => {
                          setCreativeTransformMode(1);
                          setTimeout(() => {
                            const uploadSection = document.getElementById('creative-upload-section');
                            if (uploadSection) {
                              uploadSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }
                          }, 100);
                        }}
                      >
                        <span className="font-bold text-base">Mode 1: Giữ nền người dùng</span>
                        <span className="text-sm opacity-90 leading-relaxed">
                          ✨ Giữ nguyên nền và bối cảnh từ ảnh của bạn<br/>
                          🎨 Áp dụng phong cách lên người/đối tượng chính
                        </span>
                      </Button>
                      <Button
                        variant={creativeTransformMode === 2 ? "default" : "outline"}
                        className="h-auto p-6 flex flex-col items-start gap-2 text-left"
                        onClick={() => {
                          setCreativeTransformMode(2);
                          setTimeout(() => {
                            const uploadSection = document.getElementById('creative-upload-section');
                            if (uploadSection) {
                              uploadSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }
                          }, 100);
                        }}
                      >
                        <span className="font-bold text-base">Mode 2: Dùng nền mẫu</span>
                        <span className="text-sm opacity-90 leading-relaxed">
                          👤 Giữ người/đối tượng từ ảnh của bạn<br/>
                          🌄 Thay nền và bối cảnh theo phong cách mẫu
                        </span>
                      </Button>
                    </div>
                    <div className="text-sm text-muted-foreground bg-muted/50 p-4 rounded-lg">
                      <p className="font-medium mb-1">💡 Đã chọn: Mode {creativeTransformMode}</p>
                      <p>
                        {creativeTransformMode === 1 
                          ? "Phong cách sẽ được áp dụng lên người/đối tượng trong ảnh, giữ nguyên nền của bạn"
                          : "Người/đối tượng của bạn sẽ được đặt vào bối cảnh và nền của phong cách mẫu"
                        }
                      </p>
                    </div>
                  </Card>
                )}

                {/* Upload Image Section - Show after style selection (or after mode for premium users) */}
                {creativeStyleId && !processedImage && (
                  <div id="creative-upload-section" className="space-y-4">
                    <h3 className="text-xl font-semibold flex items-center gap-2">
                      <Upload className="w-5 h-5 text-primary" />
                      {(isAdmin || isPremium) ? '3. Tải ảnh của bạn lên' : '2. Tải ảnh của bạn lên'}
                    </h3>
                    {!uploadedImage ? (
                      <Card className="p-8 bg-gradient-card border-2 border-dashed border-primary/30 hover:border-primary/50 transition-all">
                        <div className="text-center space-y-4">
                          <div className="flex justify-center">
                            <div className="p-4 rounded-full bg-primary/10">
                              <Upload className="w-12 h-12 text-primary" />
                            </div>
                          </div>
                          <div>
                            <p className="text-muted-foreground mb-2">
                              Tải ảnh lên để áp dụng phong cách <strong>{creativeStyleName}</strong>
                            </p>
                            <p className="text-sm text-muted-foreground">
                              (Chế độ: Mode {creativeTransformMode})
                            </p>
                          </div>
                          <label htmlFor="creative-upload">
                            <Button 
                              size="lg"
                              className="bg-gradient-primary hover:opacity-90 gap-2 cursor-pointer"
                              asChild
                            >
                              <span>
                                <Upload className="w-5 h-5" />
                                Chọn ảnh
                              </span>
                            </Button>
                          </label>
                          <input
                            id="creative-upload"
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={handleImageUpload}
                          />
                        </div>
                      </Card>
                    ) : (
                      <Card className="p-4 bg-gradient-card">
                        <div className="flex items-center gap-4">
                          <img 
                            src={uploadedImage} 
                            alt="Uploaded" 
                            className="w-24 h-24 object-cover rounded-lg border-2 border-primary/30"
                          />
                          <div className="flex-1">
                            <p className="font-medium">Ảnh đã tải lên ✓</p>
                            <p className="text-sm text-muted-foreground">Sẵn sàng áp dụng phong cách</p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setUploadedImage(null)}
                          >
                            {t('trends.uploaded.change', 'Đổi ảnh')}
                          </Button>
                        </div>
                      </Card>
                    )}
                  </div>
                )}

                {/* Customize Section - Show when image is uploaded AND user is admin or premium */}
                {creativeStyleId && uploadedImage && !processedImage && (isAdmin || isPremium) && (
                  <Card className="p-6 bg-gradient-card border-2 border-primary/50">
                    <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                      <ImageIcon className="w-5 h-5 text-primary" />
                      {t('trends.creative.customize_title', '4. Tùy chỉnh prompt')}
                      <Badge variant="secondary" className="ml-2">Premium</Badge>
                    </h3>
                    
                    <div className="space-y-4">
                      {/* Prompt Customization */}
                      <div>
                        <Label htmlFor="creative-prompt" className="text-sm font-medium mb-2 block">
                          {t('trends.creative.adjusted_prompt', 'Prompt đã điều chỉnh')}
                        </Label>
                        <Textarea
                          id="creative-prompt"
                          value={creativeStylePrompt}
                          onChange={(e) => setCreativeStylePrompt(e.target.value)}
                          className="min-h-[120px] font-mono text-sm"
                          placeholder={t('trends.prompt.edit_placeholder', 'Chỉnh sửa prompt...')}
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          {t('trends.prompt.edit_hint', '💡 Chỉnh sửa prompt để điều chỉnh phong cách theo ý muốn')}
                        </p>
                      </div>

                      {/* Extra Prompt */}
                      <div>
                        <Label htmlFor="creative-extra" className="text-sm font-medium mb-2 block">
                          {t('trends.prompt.extra_notes_title', 'Ghi chú thêm (Tùy chọn)')}
                        </Label>
                        <Textarea
                          id="creative-extra"
                          value={creativeExtraPrompt}
                          onChange={(e) => setCreativeExtraPrompt(e.target.value)}
                          className="min-h-[80px]"
                          placeholder={t('trends.creative.extra_placeholder', 'Thêm yêu cầu đặc biệt: màu sắc, ánh sáng, góc chụp...')}
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          {t('trends.creative.extra_hint', '✨ Ví dụ: "more vibrant colors", "golden hour lighting", "close-up shot"')}
                        </p>
                      </div>

                      {/* Apply Button */}
                      <Button
                        size="lg"
                        onClick={async () => {
                          if (!uploadedImage || !creativeReferenceUrl) {
                            toast.error(t('trends.errors.missing_info', 'Thiếu thông tin để xử lý'));
                            return;
                          }

                          setIsProcessing(true);
                          setProgress(0);
                          const progressInterval = setInterval(() => {
                            setProgress((prev) => Math.min(prev + 10, 90));
                          }, 500);

                          try {
                            const { data: { session } } = await supabase.auth.getSession();
                            if (!session) {
                              toast.error(t('trends.errors.login_required', 'Vui lòng đăng nhập'));
                              return;
                            }

                            console.log('🎨 Applying creative style:', {
                              styleId: creativeStyleId,
                              styleName: creativeStyleName,
                              transformMode: creativeTransformMode,
                              hasImage: !!uploadedImage,
                              hasReference: !!creativeReferenceUrl,
                              promptLength: creativeStylePrompt.length,
                              extraPromptLength: creativeExtraPrompt.length,
                            });

                            const fullPrompt = creativeExtraPrompt.trim()
                              ? `${creativeStylePrompt}\n\nExtra: ${creativeExtraPrompt}`
                              : creativeStylePrompt;

                            const { data, error } = await supabase.functions.invoke('process-image', {
                              body: {
                                imageUrl: uploadedImage,
                                operation: 'mimic-style',
                                prompt: fullPrompt,
                                referenceImage: creativeReferenceUrl,
                                options: {
                                  intensity: 100,
                                  transformMode: creativeTransformMode,
                                },
                                language: language,
                              },
                              headers: {
                                Authorization: `Bearer ${session.access_token}`,
                              },
                            });

                            console.log('🎨 Creative style result:', { 
                              hasData: !!data, 
                              hasError: !!error,
                              hasProcessedImage: !!data?.processedImageUrl,
                              errorMessage: error?.message || data?.error
                            });

                            if (error || data?.error) {
                              const errorMsg = data?.error || error?.message || 'Xử lý thất bại';
                              if (errorMsg.toLowerCase().includes('quota') || errorMsg.toLowerCase().includes('hết quota')) {
                                setQuotaDialogOpen(true);
                                return;
                              }
                              throw new Error(errorMsg);
                            }

                            if (!data?.processedImageUrl) {
                              throw new Error('Không nhận được ảnh kết quả');
                            }

                            setProcessedImage(data.processedImageUrl);
                            setLastUsedPrompt(fullPrompt);
                            setLastUsedTrendId(null);
                            setLastUsedStyleId(creativeStyleId);
                            
                            // Track creative style usage
                            if (creativeStyleId && user) {
                              await supabase.rpc('track_creative_style_usage', {
                                p_style_id: creativeStyleId,
                                p_user_id: user.id
                              });
                            }
                            
                            // Show success with quota info
                            if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
                              toast.success(`Áp dụng phong cách thành công! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`);
                            } else if (data.isPremium) {
                              toast.success("Áp dụng phong cách thành công! (Premium - Không giới hạn)");
                            } else {
                              toast.success("Áp dụng phong cách thành công!");
                            }
                            
                            // Scroll to result
                            setTimeout(() => {
                              const resultSection = document.getElementById('creative-result-section');
                              if (resultSection) {
                                resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }
                            }, 100);
                          } catch (error: any) {
                            console.error('❌ Error applying creative style:', error);
                            const errorMsg = error?.message || 'Có lỗi xảy ra khi xử lý ảnh';
                            toast.error(errorMsg);
                          } finally {
                            clearInterval(progressInterval);
                            setProgress(100);
                            setTimeout(() => setProgress(0), 1000);
                            setIsProcessing(false);
                            setSelectedStyle(null);
                          }
                        }}
                        className="w-full bg-gradient-primary hover:opacity-90"
                        disabled={!uploadedImage || isProcessing}
                      >
                        {isProcessing ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Đang xử lý...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 mr-2" />
                            Áp dụng phong cách
                          </>
                        )}
                      </Button>
                    </div>
                  </Card>
                )}

                {/* Apply Button for Non-Premium Users - Show when image uploaded but not customization section */}
                {creativeStyleId && uploadedImage && !processedImage && !isAdmin && !isPremium && (
                  <div className="flex justify-center">
                    <Button
                      size="lg"
                      className="bg-gradient-primary hover:opacity-90 gap-2 px-12 py-6 text-lg font-semibold"
                      onClick={handleApplyCustomStyle}
                      disabled={isProcessing}
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Đang xử lý...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-5 h-5" />
                          3. Áp dụng phong cách
                        </>
                      )}
                    </Button>
                  </div>
                )}

                {/* Premium Upgrade Notice for Free Users */}
                {creativeStyleId && !isAdmin && !isPremium && (
                  <Card className="p-6 bg-gradient-to-br from-primary/5 to-accent/5 border-primary/30">
                    <div className="text-center space-y-3">
                      <div className="flex justify-center">
                        <Badge className="bg-gradient-primary text-primary-foreground px-4 py-2 text-base">
                          ⭐ Nâng cấp Premium
                        </Badge>
                      </div>
                      <h4 className="font-bold text-lg">Mở khóa tính năng Premium</h4>
                      <ul className="text-sm space-y-2 text-left max-w-md mx-auto">
                        <li className="flex items-start gap-2">
                          <span className="text-primary">✓</span>
                          <span>Không có quảng cáo</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-primary">✓</span>
                          <span>Nhận 20 credits mỗi ngày</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-primary">✓</span>
                          <span>Truy cập mẫu VIP trong Thư viện Xu hướng</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-primary">✓</span>
                          <span>Chọn chế độ Transform (Mode 1/2)</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="text-primary">✓</span>
                          <span>Tùy chỉnh prompt chi tiết</span>
                        </li>
                      </ul>
                      <Button 
                        className="bg-gradient-primary hover:opacity-90 mt-4"
                        onClick={() => navigate('/premium')}
                      >
                        Nâng cấp ngay
                      </Button>
                    </div>
                  </Card>
                )}

                {/* Result Section - Show processed image */}
                {processedImage && (
                  <Card id="creative-result-section" className="p-6 bg-gradient-card border-2 border-accent/50 animate-slide-up">
                    <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-accent" />
                      Kết quả - {creativeStyleName}
                    </h3>
                    <div className="space-y-4">
                      <div className="relative rounded-lg overflow-hidden border-2 border-accent/30">
                        <img
                          src={processedImage}
                          alt="Result"
                          className="w-full h-auto"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          onClick={() => {
                            const link = document.createElement('a');
                            link.href = processedImage;
                            link.download = `creative-${Date.now()}.png`;
                            link.click();
                            toast.success("Đang tải xuống...");
                          }}
                          className="bg-gradient-primary hover:opacity-90"
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          Tải xuống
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
                        <Button
                          variant="outline"
                          onClick={() => navigate("/history")}
                        >
                          Xem lịch sử
                        </Button>
                      </div>
                    </div>
                  </Card>
                )}
              </TabsContent>
            </Tabs>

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
      
      {/* Image Compression Progress */}
      <Dialog open={isCompressing} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md">
          <ImageCompressionProgress 
            progress={compressionProgress} 
            fileName={compressingFileName}
          />
        </DialogContent>
      </Dialog>
    </div>
    </TooltipProvider>
  );
}