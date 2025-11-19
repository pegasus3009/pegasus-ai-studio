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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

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
  const [extraPrompt, setExtraPrompt] = useState("");
  const [transformOption, setTransformOption] = useState<'artistic' | 'full'>('full');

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
      // Validate style image URL
      if (!styleImageUrl || styleImageUrl.trim() === '') {
        throw new Error("Phong cách này chưa có ảnh mẫu. Vui lòng liên hệ admin.");
      }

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

      console.log('🎨 Creative Style Processing:', {
        operation: 'mimic-style',
        userImage: compressedReference?.substring(0, 50) + '...',
        styleTemplate: styleImageUrl?.substring(0, 50) + '...',
        stylePrompt: stylePrompt.substring(0, 100) + '...',
        transformMode: 2,
        hasPrompt: !!stylePrompt,
        promptLength: stylePrompt?.length,
        hasReference: !!compressedReference,
        hasStyleImage: !!styleImageUrl
      });

      // Conditional body based on option
      const requestBody: any = {
        imageUrl: compressedReference,          // User's photo
        operation: 'mimic-style',
        prompt: extraPrompt?.trim() 
          ? `${stylePrompt}\n\nGhi chú bổ sung: ${extraPrompt.trim()}` 
          : stylePrompt,
        options: {
          intensity: 100,
          transformMode: 2
        },
        language: 'vi',
        styleId: styleId  // Track which style was used
      };

      // Only send referenceImage for FULL transformation
      if (transformOption === 'full') {
        requestBody.referenceImage = styleImageUrl;  // Style template image
      }

      // Call edge function using mimic-style
      const { data, error: invokeError } = await supabase.functions.invoke('process-image', {
        body: requestBody,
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
        
        // Track creative style usage
        if (styleId && user) {
          await supabase.rpc('track_creative_style_usage', {
            p_style_id: styleId,
            p_user_id: user.id
          });
        }
        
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
    setExtraPrompt("");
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
                <div className="space-y-4 pt-4 border-t">
                  <Label className="text-base font-semibold">Chế độ chuyển đổi:</Label>
                  <RadioGroup 
                    value={transformOption} 
                    onValueChange={(v) => setTransformOption(v as 'artistic' | 'full')}
                  >
                    {/* Option 2: Full Transformation (Default) */}
                    <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-accent/50 cursor-pointer">
                      <RadioGroupItem value="full" id="full" />
                      <div className="space-y-1 flex-1">
                        <Label htmlFor="full" className="cursor-pointer font-medium flex items-center gap-2">
                          ✨ Chuyển đổi hoàn toàn <Badge variant="secondary">Mặc định</Badge>
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Giữ nguyên <strong>khuôn mặt</strong> của bạn, nhưng thay đổi <strong>trang phục, tư thế, 
                          ánh sáng, màu sắc và background</strong> theo phong cách mẫu.
                        </p>
                      </div>
                    </div>
                    
                    {/* Option 1: Artistic Effects Only */}
                    <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-accent/50 cursor-pointer">
                      <RadioGroupItem value="artistic" id="artistic" />
                      <div className="space-y-1 flex-1">
                        <Label htmlFor="artistic" className="cursor-pointer font-medium">
                          🎨 Hiệu ứng nghệ thuật
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Giữ nguyên <strong>100% người</strong> của bạn (mặt, body, trang phục, tư thế). 
                          Chỉ thay đổi <strong>ánh sáng, màu sắc và background</strong>.
                        </p>
                      </div>
                    </div>
                  </RadioGroup>
                </div>
              )}

              {referenceImage && (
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
