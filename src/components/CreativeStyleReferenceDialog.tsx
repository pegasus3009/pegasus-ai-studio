import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload, Loader2, ArrowRight, Download, X, AlertCircle, RotateCcw, Info } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/imageUtils";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/contexts/LanguageContext";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";

interface CreativeStyleReferenceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  styleName: string;
  stylePrompt: string;
  styleImageUrl: string;
  styleId: string;
}

export function CreativeStyleReferenceDialog({
  open,
  onOpenChange,
  styleName,
  stylePrompt,
  styleImageUrl,
  styleId
}: CreativeStyleReferenceDialogProps) {
  const { user } = useAuth();
  const { t, tDynamic } = useLanguage();
  const [step, setStep] = useState<'upload' | 'processing' | 'result'>("upload");
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [processedImage2, setProcessedImage2] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [styleIntensity, setStyleIntensity] = useState(70);
  const [extraPrompt, setExtraPrompt] = useState("");
  const [transformMode, setTransformMode] = useState<1 | 2 | 3>(2);

  const handleReferenceImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn file ảnh hợp lệ');
      return;
    }

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      toast.error('Kích thước ảnh quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.');
      return;
    }

    setReferenceFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setReferenceImage(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const runProcessing = async () => {
    setStep("processing");
    setIsProcessing(true);
    setProgress(0);
    setError(null);

    try {
      // Validate prompt
      if (!stylePrompt || stylePrompt.trim() === '') {
        throw new Error("Phong cách này chưa có prompt. Vui lòng liên hệ admin.");
      }

      // Record usage first
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (currentUser) {
        await supabase
          .from('creative_style_usage')
          .insert({
            style_id: styleId,
            user_id: currentUser.id
          });
      }

      setProgress(10);
      
      // Compress user image
      const compressedReference = await compressImage(referenceImage as string, 2, 2048);
      setProgress(30);

      // Get session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Vui lòng đăng nhập để sử dụng chức năng này");
      }

      setProgress(40);

      console.log('Sending to edge function:', {
        operation: 'mimic-style',
        hasPrompt: !!stylePrompt,
        promptLength: stylePrompt?.length,
        hasReference: !!compressedReference,
        hasStyleImage: !!styleImageUrl
      });

      // Call edge function using mimic-style (to pass style template image)
      const { data, error: invokeError } = await supabase.functions.invoke('process-image', {
        body: {
          imageUrl: compressedReference,          // User's photo
          referenceImage: styleImageUrl,          // Style template image
          operation: 'mimic-style',
          prompt: extraPrompt?.trim() ? `${stylePrompt}\n\nGhi chú bổ sung: ${extraPrompt.trim()}` : stylePrompt,
          options: {
            intensity: styleIntensity,
            transformMode: transformMode
          },
          language: 'vi'
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      setProgress(70);

      if (invokeError) {
        console.error('Edge function error:', invokeError);
        const errorMsg = invokeError.message || 'Xử lý ảnh thất bại';
        throw new Error(`Lỗi xử lý: ${errorMsg}`);
      }

      if (!data) {
        throw new Error('Không nhận được phản hồi từ server. Vui lòng thử lại.');
      }

      console.log('Edge function response:', data);

      if (data.error) {
        // Display specific error from edge function
        throw new Error(`Lỗi AI: ${data.error}`);
      }

      setProgress(100);

      if (data.processedImageUrl) {
        setProcessedImage(data.processedImageUrl);
        setProcessedImage2(data.processedImageUrl2 || null); // Save second image if exists
        setStep("result");
        if (data.processedImageUrl2) {
          toast.success("Đã tạo 2 phiên bản ảnh theo yêu cầu!");
        } else {
          toast.success("Đã áp dụng phong cách thành công!");
        }
      } else {
        throw new Error("AI không trả về ảnh. Có thể do ảnh không phù hợp hoặc prompt không đủ chi tiết. Vui lòng thử ảnh khác.");
      }
    } catch (err: any) {
      console.error('Processing error details:', {
        error: err,
        message: err.message,
        stack: err.stack
      });
      
      // Determine user-friendly error message
      let userMessage = err.message || "Có lỗi xảy ra khi xử lý ảnh";
      
      // Check for specific error types
      if (err.message?.includes('insufficient_quota')) {
        userMessage = "Bạn đã hết quota. Vui lòng nạp thêm credits.";
      } else if (err.message?.includes('timeout')) {
        userMessage = "Xử lý ảnh quá lâu. Vui lòng thử lại với ảnh nhỏ hơn.";
      } else if (err.message?.includes('Phong cách này chưa có prompt')) {
        userMessage = "Phong cách này chưa được cấu hình đầy đủ. Vui lòng thử phong cách khác hoặc liên hệ admin.";
      }
      
      setError(userMessage);
      toast.error(userMessage, {
        duration: 5000,
        description: "Nếu vấn đề tiếp tục, vui lòng liên hệ hỗ trợ."
      });
      setStep("result"); // Show error in result step instead of going back to upload
    } finally {
      setIsProcessing(false);
    }
  };

  const handleContinue = async () => {
    if (!referenceImage) {
      toast.error("Vui lòng upload ảnh tham chiếu");
      return;
    }
    await runProcessing();
  };

  const handleDownload = async () => {
    if (!processedImage) return;
    
    try {
      // Download first image
      const response = await fetch(processedImage);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `creative-style-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      // Download second image if exists
      if (processedImage2) {
        const response2 = await fetch(processedImage2);
        const blob2 = await response2.blob();
        const url2 = window.URL.createObjectURL(blob2);
        const a2 = document.createElement('a');
        a2.href = url2;
        a2.download = `creative-style-${Date.now()}-v2.png`;
        document.body.appendChild(a2);
        a2.click();
        window.URL.revokeObjectURL(url2);
        document.body.removeChild(a2);
      }
      
      toast.success(processedImage2 ? "Đã tải cả 2 ảnh về!" : "Đã tải ảnh về!");
    } catch (error) {
      console.error('Download error:', error);
      toast.error("Không thể tải ảnh. Vui lòng thử lại.");
    }
  };

  const handleRegenerate = async () => {
    if (!referenceImage) return;
    await runProcessing();
  };

  const handleClose = () => {
    if (isProcessing) {
      toast.error("Đang xử lý ảnh, vui lòng đợi...");
      return;
    }
    
    // Warn if closing with result
    if (processedImage && step === 'result') {
      const confirmed = confirm("Bạn chưa tải ảnh về. Đóng cửa sổ sẽ mất ảnh đã tạo. Bạn có chắc muốn đóng?");
      if (!confirmed) return;
    }
    
    // Reset all states
    setStep("upload");
    setReferenceImage(null);
    setReferenceFile(null);
    setIsProcessing(false);
    setProgress(0);
    setProcessedImage(null);
    setProcessedImage2(null);
    setError(null);
    setStyleIntensity(70);
    setExtraPrompt("");
    setTransformMode(2);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {step === 'upload' && t('creative_dialog.apply_style', 'Áp dụng phong cách sáng tạo')}
            {step === 'processing' && t('creative_dialog.processing', 'Đang xử lý...')}
            {step === 'result' && t('creative_dialog.result', 'Kết quả')}
          </DialogTitle>
          <DialogDescription>
            <span className="font-medium">{t('creative_dialog.style', 'Phong cách')}: </span>{tDynamic('creative_style', styleId, 'name', styleName)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Step 1: Upload */}
          {step === 'upload' && (
            <>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm text-muted-foreground">
                  {t('creative_dialog.upload_prompt', 'Upload ảnh của bạn để áp dụng phong cách')} "<strong>{tDynamic('creative_style', styleId, 'name', styleName)}</strong>"
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">{t('creative_dialog.your_image', 'Ảnh của bạn')}</label>
                {!referenceImage ? (
                  <div className="border-2 border-dashed rounded-lg p-12 flex items-center justify-center hover:border-primary transition-colors">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleReferenceImageSelect}
                      className="hidden"
                      id="reference-image-upload"
                      disabled={isProcessing}
                    />
                    <label
                      htmlFor="reference-image-upload"
                      className="cursor-pointer flex flex-col items-center gap-3 text-center"
                    >
                      <Upload className="w-16 h-16 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground font-medium mb-1">
                          {t('creative_dialog.click_select', 'Nhấn để chọn ảnh của bạn')}
                        </p>
                        <p className="text-xs text-orange-600 dark:text-orange-400 font-medium">
                          {t('creative_dialog.image_quality_note', '⚠️ Lưu ý: Ảnh phải rõ nét để có kết quả tốt nhất')}
                        </p>
                      </div>
                    </label>
                  </div>
                ) : (
                  <div className="relative border-2 border-primary rounded-lg overflow-hidden">
                    <img
                      src={referenceImage}
                      alt="Your photo"
                      className="w-full h-80 object-contain bg-muted/30"
                    />
                    <Button
                      size="icon"
                      variant="destructive"
                      className="absolute top-2 right-2"
                      onClick={() => {
                        setReferenceImage(null);
                        setReferenceFile(null);
                      }}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {t('creative_dialog.ai_description', 'AI sẽ áp dụng phong cách')} "<strong>{tDynamic('creative_style', styleId, 'name', styleName)}</strong>" {t('creative_dialog.quality_tip', 'lên ảnh của bạn. Hãy chọn ảnh rõ nét và có ánh sáng tốt để có kết quả đẹp nhất.')}
                </AlertDescription>
              </Alert>

              {referenceImage && (
                <div className="space-y-3 p-4 bg-muted/50 rounded-lg border">
                  <label className="text-sm font-medium flex items-center gap-2">
                    🎨 Chế độ Transform
                  </label>
                  <div className="grid gap-3">
                    {/* Mode 1: User's Background */}
                    <button
                      type="button"
                      onClick={() => setTransformMode(1)}
                      className={`p-4 rounded-lg border-2 transition-all ${
                        transformMode === 1 
                          ? 'border-primary bg-primary/10' 
                          : 'border-border hover:border-primary/50'
                      }`}
                    >
                      <div className="flex gap-3 items-start">
                        {/* Visual Preview */}
                        <div className="flex gap-1 items-center shrink-0 bg-background/50 p-2 rounded border">
                          <div className="flex flex-col gap-0.5">
                            <div className="w-6 h-6 rounded border-2 border-primary bg-primary/20 flex items-center justify-center text-[10px]">
                              👤
                            </div>
                            <div className="text-[8px] text-center text-muted-foreground">Ảnh bạn</div>
                          </div>
                          <div className="text-lg mx-1">+</div>
                          <div className="flex flex-col gap-0.5">
                            <div className="w-6 h-6 rounded border-2 border-blue-500 bg-blue-500/20 flex items-center justify-center text-[10px]">
                              🏠
                            </div>
                            <div className="text-[8px] text-center text-muted-foreground">Nền bạn</div>
                          </div>
                        </div>
                        
                        <div className="flex-1 text-left">
                          <div className="font-medium text-sm flex items-center gap-2">
                            {transformMode === 1 && <span className="text-primary">✓</span>}
                            Option 1: Theo bối cảnh của bạn
                            <HoverCard>
                              <HoverCardTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  className="ml-auto text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  <Info className="w-4 h-4" />
                                </button>
                              </HoverCardTrigger>
                              <HoverCardContent className="w-80" side="right">
                                <div className="space-y-3">
                                  <h4 className="font-semibold text-sm">Mode 1: Giữ nền của bạn</h4>
                                  <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                                    <div className="flex flex-col items-center gap-1 flex-1">
                                      <div className="w-16 h-16 rounded-lg border-2 border-primary bg-primary/10 flex items-center justify-center text-2xl">
                                        👤
                                      </div>
                                      <span className="text-xs text-center">Người trong<br/>ảnh của bạn</span>
                                    </div>
                                    <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0" />
                                    <div className="flex flex-col items-center gap-1 flex-1">
                                      <div className="w-16 h-16 rounded-lg border-2 border-blue-500 bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center text-xl relative">
                                        <span className="absolute top-1 left-1 text-xs">🏠</span>
                                        <span className="text-2xl">👤</span>
                                        <span className="absolute bottom-1 right-1 text-xs">✨</span>
                                      </div>
                                      <span className="text-xs text-center">Người + Phong cách<br/>trong nền bạn</span>
                                    </div>
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    AI sẽ giữ nguyên <strong>nền và bối cảnh từ ảnh của bạn</strong>, chỉ thay đổi nhân vật theo phong cách mẫu (trang phục, tóc, tư thế).
                                  </p>
                                </div>
                              </HoverCardContent>
                            </HoverCard>
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            Nhân vật từ ảnh bạn + Phong cách mẫu + Giữ nền của bạn
                          </div>
                        </div>
                      </div>
                    </button>
                    
                    {/* Mode 2: Template Background */}
                    <button
                      type="button"
                      onClick={() => setTransformMode(2)}
                      className={`p-4 rounded-lg border-2 transition-all ${
                        transformMode === 2 
                          ? 'border-primary bg-primary/10' 
                          : 'border-border hover:border-primary/50'
                      }`}
                    >
                      <div className="flex gap-3 items-start">
                        {/* Visual Preview */}
                        <div className="flex gap-1 items-center shrink-0 bg-background/50 p-2 rounded border">
                          <div className="flex flex-col gap-0.5">
                            <div className="w-6 h-6 rounded border-2 border-primary bg-primary/20 flex items-center justify-center text-[10px]">
                              👤
                            </div>
                            <div className="text-[8px] text-center text-muted-foreground">Ảnh bạn</div>
                          </div>
                          <div className="text-lg mx-1">+</div>
                          <div className="flex flex-col gap-0.5">
                            <div className="w-6 h-6 rounded border-2 border-purple-500 bg-purple-500/20 flex items-center justify-center text-[10px]">
                              🎨
                            </div>
                            <div className="text-[8px] text-center text-muted-foreground">Nền mẫu</div>
                          </div>
                        </div>
                        
                        <div className="flex-1 text-left">
                          <div className="font-medium text-sm flex items-center gap-2">
                            {transformMode === 2 && <span className="text-primary">✓</span>}
                            Option 2: Giữ bối cảnh mẫu
                            <HoverCard>
                              <HoverCardTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  className="ml-auto text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  <Info className="w-4 h-4" />
                                </button>
                              </HoverCardTrigger>
                              <HoverCardContent className="w-80" side="right">
                                <div className="space-y-3">
                                  <h4 className="font-semibold text-sm">Mode 2: Giữ nền mẫu (Mặc định)</h4>
                                  <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
                                    <div className="flex flex-col items-center gap-1 flex-1">
                                      <div className="w-16 h-16 rounded-lg border-2 border-primary bg-primary/10 flex items-center justify-center text-2xl">
                                        👤
                                      </div>
                                      <span className="text-xs text-center">Người trong<br/>ảnh của bạn</span>
                                    </div>
                                    <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0" />
                                    <div className="flex flex-col items-center gap-1 flex-1">
                                      <div className="w-16 h-16 rounded-lg border-2 border-purple-500 bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center text-xl relative">
                                        <span className="absolute top-1 left-1 text-xs">🎨</span>
                                        <span className="text-2xl">👤</span>
                                        <span className="absolute bottom-1 right-1 text-xs">✨</span>
                                      </div>
                                      <span className="text-xs text-center">Người + Phong cách<br/>trong nền mẫu</span>
                                    </div>
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    AI sẽ đặt nhân vật của bạn vào <strong>nền và bối cảnh từ ảnh mẫu</strong>, áp dụng đầy đủ phong cách (trang phục, tóc, tư thế, bối cảnh).
                                  </p>
                                </div>
                              </HoverCardContent>
                            </HoverCard>
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            Nhân vật từ ảnh bạn + Phong cách mẫu + Nền mẫu (mặc định)
                          </div>
                        </div>
                      </div>
                    </button>
                    
                    {/* Mode 3: Both Versions */}
                    <button
                      type="button"
                      onClick={() => setTransformMode(3)}
                      className={`p-4 rounded-lg border-2 transition-all ${
                        transformMode === 3 
                          ? 'border-primary bg-primary/10' 
                          : 'border-border hover:border-primary/50'
                      }`}
                    >
                      <div className="flex gap-3 items-start">
                        {/* Visual Preview */}
                        <div className="flex gap-1 items-center shrink-0 bg-background/50 p-2 rounded border">
                          <div className="flex flex-col gap-0.5">
                            <div className="grid grid-cols-2 gap-0.5">
                              <div className="w-3 h-3 rounded-sm border border-blue-500 bg-blue-500/20 flex items-center justify-center text-[6px]">🏠</div>
                              <div className="w-3 h-3 rounded-sm border border-purple-500 bg-purple-500/20 flex items-center justify-center text-[6px]">🎨</div>
                            </div>
                            <div className="text-[8px] text-center text-muted-foreground">2 ảnh</div>
                          </div>
                        </div>
                        
                        <div className="flex-1 text-left">
                          <div className="font-medium text-sm flex items-center gap-2">
                            {transformMode === 3 && <span className="text-primary">✓</span>}
                            Option 3: Tạo cả 2 ảnh
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">2 credits</Badge>
                            <HoverCard>
                              <HoverCardTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  className="ml-auto text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  <Info className="w-4 h-4" />
                                </button>
                              </HoverCardTrigger>
                              <HoverCardContent className="w-80" side="right">
                                <div className="space-y-3">
                                  <h4 className="font-semibold text-sm">Mode 3: Tạo cả 2 phiên bản</h4>
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-2 p-2 bg-blue-500/10 rounded border border-blue-500/30">
                                      <div className="w-12 h-12 rounded border-2 border-blue-500 bg-gradient-to-br from-blue-500/20 to-blue-600/20 flex items-center justify-center relative shrink-0">
                                        <span className="absolute top-0.5 left-0.5 text-[8px]">🏠</span>
                                        <span className="text-lg">👤</span>
                                      </div>
                                      <div className="text-xs">
                                        <div className="font-medium">Ảnh 1: Nền của bạn</div>
                                        <div className="text-muted-foreground">Phong cách + Nền gốc</div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2 p-2 bg-purple-500/10 rounded border border-purple-500/30">
                                      <div className="w-12 h-12 rounded border-2 border-purple-500 bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center relative shrink-0">
                                        <span className="absolute top-0.5 left-0.5 text-[8px]">🎨</span>
                                        <span className="text-lg">👤</span>
                                      </div>
                                      <div className="text-xs">
                                        <div className="font-medium">Ảnh 2: Nền mẫu</div>
                                        <div className="text-muted-foreground">Phong cách + Nền mẫu</div>
                                      </div>
                                    </div>
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    AI sẽ tạo <strong>2 ảnh khác nhau</strong>: một với nền của bạn, một với nền từ mẫu. Giúp bạn có nhiều lựa chọn hơn!
                                  </p>
                                  <Badge variant="outline" className="text-xs">
                                    Tốn 2 credits thay vì 1
                                  </Badge>
                                </div>
                              </HoverCardContent>
                            </HoverCard>
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            Tạo 2 phiên bản: một với nền của bạn, một với nền mẫu
                          </div>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {referenceImage && (
                <>
                  <div className="space-y-3 p-4 bg-muted/50 rounded-lg border">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium">
                        {t('creative_dialog.style_intensity', 'Cường độ phong cách')}
                      </label>
                      <Badge variant="secondary" className="text-sm font-bold">
                        {styleIntensity}%
                      </Badge>
                    </div>
                    <input
                      type="range"
                      min="30"
                      max="100"
                      step="5"
                      value={styleIntensity}
                      onChange={(e) => setStyleIntensity(Number(e.target.value))}
                      className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>30% (Nhẹ)</span>
                      <span>65% (Cân bằng)</span>
                      <span>100% (Mạnh)</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {styleIntensity < 55 && t('creative_dialog.intensity_light_v2', 'Blend nhẹ: Giữ phần lớn đặc điểm ảnh gốc, chỉ thêm chút phong cách')}
                      {styleIntensity >= 55 && styleIntensity < 80 && t('creative_dialog.intensity_balanced', 'Blend cân bằng: Kết hợp hài hòa giữa ảnh gốc và phong cách mẫu')}
                      {styleIntensity >= 80 && t('creative_dialog.intensity_strong_v2', 'Blend mạnh: Áp dụng phong cách mẫu mạnh mẽ, ưu tiên phong cách hơn ảnh gốc')}
                    </p>
                  </div>

                  <div className="space-y-2 p-4 bg-muted/30 rounded-lg border">
                    <label className="text-sm font-medium">{t('creative_dialog.extra_prompt', 'Ghi chú prompt thêm (tùy chọn)')}</label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setExtraPrompt(prev => prev ? `${prev}, đổi nền` : 'đổi nền')}
                        className="h-7 text-xs"
                      >
                        🖼️ {t('creative_dialog.change_bg', 'Đổi nền')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setExtraPrompt(prev => prev ? `${prev}, thêm đạo cụ` : 'thêm đạo cụ')}
                        className="h-7 text-xs"
                      >
                        ✨ {t('creative_dialog.add_props', 'Thêm đạo cụ')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setExtraPrompt(prev => prev ? `${prev}, tăng ánh sáng` : 'tăng ánh sáng')}
                        className="h-7 text-xs"
                      >
                        💡 {t('creative_dialog.increase_brightness', 'Tăng sáng')}
                      </Button>
                    </div>
                    <Textarea
                      value={extraPrompt}
                      onChange={(e) => setExtraPrompt(e.target.value)}
                      placeholder={t('creative_dialog.prompt_placeholder', 'VD: thêm con mèo vào bối cảnh, thay đổi nền thành bãi biển, làm tóc sáng hơn...')}
                      className="min-h-24"
                    />
                    <p className="text-xs text-muted-foreground">{t('creative_dialog.prompt_note', 'Ghi chú sẽ được gửi kèm prompt của phong cách để AI xử lý.')}</p>
                  </div>
                </>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={handleClose}
                  className="flex-1"
                >
                  {t('creative_dialog.cancel', 'Hủy')}
                </Button>
                <Button
                  onClick={handleContinue}
                  disabled={!referenceImage}
                  className="flex-1"
                >
                  {t('creative_dialog.apply_button', 'Áp dụng phong cách')}
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </>
          )}

          {/* Step 2: Processing */}
          {step === 'processing' && (
            <>
              <div className="space-y-4">
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-16 h-16 animate-spin text-primary" />
                </div>
                
                <Progress value={progress} className="w-full" />
                
                <p className="text-center text-sm text-muted-foreground">
                  Đang áp dụng phong cách "{styleName}"...
                  <br />
                  <span className="text-xs">Vui lòng đợi, quá trình này có thể mất 20-30 giây</span>
                </p>
              </div>
            </>
          )}

          {/* Step 3: Result */}
          {step === 'result' && (
            <>
              {error ? (
                <>
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <div className="space-y-2">
                        <p className="font-semibold">Không thể xử lý ảnh</p>
                        <p>{error}</p>
                      </div>
                    </AlertDescription>
                  </Alert>
                  
                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setError(null);
                        setStep("upload");
                      }}
                      className="flex-1"
                    >
                      Thử lại
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={handleClose}
                      className="flex-1"
                    >
                      Đóng
                    </Button>
                  </div>
                </>
              ) : processedImage ? (
                <>
                  <div className="bg-muted/50 rounded-lg p-3 text-center">
                    <p className="text-sm font-medium text-primary">
                      ✓ {processedImage2 ? 'Đã tạo 2 phiên bản ảnh thành công!' : 'Đã áp dụng phong cách thành công!'}
                    </p>
                  </div>

                  {processedImage2 ? (
                    // Dual images layout (Mode 3)
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Version 1: Template Background */}
                        <div className="space-y-2">
                          <label className="text-sm font-medium flex items-center gap-2">
                            <span className="bg-primary text-primary-foreground rounded px-2 py-0.5 text-xs font-bold">V1</span>
                            Bối cảnh mẫu
                          </label>
                          <div className="relative border-2 border-primary rounded-lg overflow-hidden bg-muted/30">
                            <img
                              src={processedImage}
                              alt="Version 1 - Template Background"
                              className="w-full object-contain"
                            />
                            <div className="absolute top-2 right-2">
                              <Badge variant="default" className="shadow-lg text-xs">
                                🎨 Bối cảnh mẫu
                              </Badge>
                            </div>
                          </div>
                        </div>

                        {/* Version 2: User Background */}
                        <div className="space-y-2">
                          <label className="text-sm font-medium flex items-center gap-2">
                            <span className="bg-secondary text-secondary-foreground rounded px-2 py-0.5 text-xs font-bold">V2</span>
                            Bối cảnh của bạn
                          </label>
                          <div className="relative border-2 border-secondary rounded-lg overflow-hidden bg-muted/30">
                            <img
                              src={processedImage2}
                              alt="Version 2 - User Background"
                              className="w-full object-contain"
                            />
                            <div className="absolute top-2 right-2">
                              <Badge variant="secondary" className="shadow-lg text-xs">
                                📸 Bối cảnh gốc
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    // Single image layout (Mode 1 or 2)
                    <div className="space-y-2">
                      <label className="text-sm font-medium flex items-center gap-2">
                        <span className="bg-primary text-primary-foreground rounded px-2 py-0.5 text-xs font-bold">KẾT QUẢ</span>
                        Ảnh sau khi áp dụng phong cách
                      </label>
                      <div className="relative border-2 border-primary rounded-lg overflow-hidden bg-muted/30">
                        <img
                          src={processedImage}
                          alt="Result"
                          className="w-full object-contain"
                        />
                        <div className="absolute top-2 right-2">
                          <Badge variant="default" className="shadow-lg">
                            ✨ AI đã xử lý
                          </Badge>
                        </div>
                      </div>
                    </div>
                  )}

                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-orange-600 dark:text-orange-400">
                      <strong>Lưu ý:</strong> Hãy tải ảnh về trước khi đóng cửa sổ. Đóng cửa sổ sẽ mất ảnh đã tạo!
                    </AlertDescription>
                  </Alert>

                  <div className="flex flex-col gap-2 pt-2">
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        onClick={handleRegenerate}
                        disabled={isProcessing}
                        className="flex-1"
                      >
                        <RotateCcw className="w-4 h-4 mr-2" />
                        Tạo lại
                      </Button>
                      <Button
                        onClick={handleDownload}
                        className="flex-1"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        {processedImage2 ? 'Tải cả 2 ảnh' : 'Tải về'}
                      </Button>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setStep("upload");
                          setProcessedImage(null);
                          setProcessedImage2(null);
                          setError(null);
                        }}
                        className="flex-1"
                      >
                        🎨 Remix (điều chỉnh lại)
                      </Button>
                      <Button
                        variant="outline"
                        onClick={handleClose}
                        className="flex-1"
                      >
                        <X className="w-4 h-4 mr-2" />
                        Đóng
                      </Button>
                    </div>
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
