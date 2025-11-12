import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Upload, Loader2, ArrowRight, Download, X, AlertCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/lib/imageUtils";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";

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
  const [step, setStep] = useState<'upload' | 'processing' | 'result'>("upload");
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [styleIntensity, setStyleIntensity] = useState(100);
  const [extraPrompt, setExtraPrompt] = useState("");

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
      
      // Compress images
      const compressedReference = await compressImage(referenceImage as string, 2, 2048);
      setProgress(20);
      
      const compressedTemplate = await compressImage(styleImageUrl, 2, 2048);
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
        hasTemplate: !!compressedTemplate
      });

      // Call edge function using mimic-style for better style transfer
      const { data, error: invokeError } = await supabase.functions.invoke('process-image', {
        body: {
          imageUrl: compressedReference,          // User's photo (base)
          referenceImage: compressedTemplate,     // Template/example (style)
          operation: 'mimic-style',
          prompt: extraPrompt?.trim() ? `${stylePrompt}\n\nGhi chú bổ sung: ${extraPrompt.trim()}` : stylePrompt,
          language: 'vi',
          options: { intensity: styleIntensity }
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
        setStep("result");
        toast.success("Đã áp dụng phong cách thành công!");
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
      toast.success("Đã tải ảnh về!");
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
    setError(null);
    setStyleIntensity(100);
    setExtraPrompt("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {step === 'upload' && "Áp dụng phong cách sáng tạo"}
            {step === 'processing' && "Đang xử lý..."}
            {step === 'result' && "Kết quả"}
          </DialogTitle>
          <DialogDescription>
            <span className="font-medium">Phong cách: </span>{styleName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Step 1: Upload */}
          {step === 'upload' && (
            <>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm text-muted-foreground">
                  Upload ảnh của bạn để áp dụng phong cách và bố cục từ mẫu này
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {/* Template Image */}
                <div className="space-y-2">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <span className="bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">1</span>
                    Ảnh mẫu (Template)
                  </label>
                  <div className="relative border-2 border-primary/20 rounded-lg overflow-hidden bg-muted/30">
                    <img
                      src={styleImageUrl}
                      alt={styleName}
                      className="w-full h-64 object-contain"
                    />
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background/90 to-transparent p-2">
                      <p className="text-xs text-center font-medium">Phong cách sẽ được áp dụng từ mẫu này</p>
                    </div>
                  </div>
                </div>

                {/* User Upload */}
                <div className="space-y-2">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <span className="bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">2</span>
                    Ảnh của bạn (Tham chiếu)
                  </label>
                  {!referenceImage ? (
                    <div className="border-2 border-dashed rounded-lg p-8 h-64 flex items-center justify-center hover:border-primary transition-colors">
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
                        className="cursor-pointer flex flex-col items-center gap-2 text-center"
                      >
                        <Upload className="w-12 h-12 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground font-medium">
                          Nhấn để chọn ảnh của bạn
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Ảnh này sẽ được áp dụng phong cách từ mẫu
                        </span>
                      </label>
                    </div>
                  ) : (
                    <div className="relative border-2 border-primary rounded-lg overflow-hidden">
                      <img
                        src={referenceImage}
                        alt="Your photo"
                        className="w-full h-64 object-contain bg-muted/30"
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
              </div>

              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  AI sẽ phân tích phong cách, màu sắc, ánh sáng và bố cục từ <strong>Ảnh mẫu</strong> và áp dụng lên <strong>Ảnh của bạn</strong>
                </AlertDescription>
              </Alert>

              {referenceImage && (
                <>
                  <div className="space-y-3 p-4 bg-muted/50 rounded-lg border">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium">
                        Cường độ phong cách
                      </label>
                      <Badge variant="secondary" className="text-sm font-bold">
                        {styleIntensity}%
                      </Badge>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="5"
                      value={styleIntensity}
                      onChange={(e) => setStyleIntensity(Number(e.target.value))}
                      className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>0% (Nhẹ - giữ nguyên ảnh gốc)</span>
                      <span>50% (Cân bằng)</span>
                      <span>100% (Mạnh - theo mẫu)</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {styleIntensity <= 30 && "Blend nhẹ: Giữ phần lớn đặc điểm ảnh gốc, chỉ thêm chút phong cách"}
                      {styleIntensity > 30 && styleIntensity < 70 && "Blend cân bằng: Kết hợp hài hòa giữa ảnh gốc và phong cách mẫu"}
                      {styleIntensity >= 70 && "Blend mạnh: Áp dụng phong cách mẫu mạnh mẽ, ưu tiên phong cách hơn ảnh gốc"}
                    </p>
                  </div>

                  <div className="space-y-2 p-4 bg-muted/30 rounded-lg border">
                    <label className="text-sm font-medium">Ghi chú prompt thêm (tùy chọn)</label>
                    <Textarea
                      value={extraPrompt}
                      onChange={(e) => setExtraPrompt(e.target.value)}
                      placeholder="VD: thêm con mèo vào bối cảnh, thay đổi nền thành bãi biển, làm tóc sáng hơn..."
                      className="min-h-24"
                    />
                    <p className="text-xs text-muted-foreground">Ghi chú sẽ được gửi kèm prompt của phong cách để AI xử lý.</p>
                  </div>
                </>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={handleClose}
                  className="flex-1"
                >
                  Hủy
                </Button>
                <Button
                  onClick={handleContinue}
                  disabled={!referenceImage}
                  className="flex-1"
                >
                  Áp dụng phong cách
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
                      ✓ Đã áp dụng phong cách thành công!
                    </p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    {/* Template/Mẫu */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium flex items-center gap-2">
                        <span className="bg-secondary text-secondary-foreground rounded px-2 py-0.5 text-xs font-bold">MẪU</span>
                        Ảnh gốc (Template)
                      </label>
                      <div className="relative border-2 rounded-lg overflow-hidden bg-muted/30">
                        <img
                          src={styleImageUrl}
                          alt="Template"
                          className="w-full h-80 object-contain"
                        />
                      </div>
                    </div>

                    {/* Result/Sản phẩm */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium flex items-center gap-2">
                        <span className="bg-primary text-primary-foreground rounded px-2 py-0.5 text-xs font-bold">SẢN PHẨM</span>
                        Kết quả sau xử lý
                      </label>
                      <div className="relative border-2 border-primary rounded-lg overflow-hidden bg-muted/30">
                        <img
                          src={processedImage}
                          alt="Result"
                          className="w-full h-80 object-contain"
                        />
                        <div className="absolute top-2 right-2">
                          <Badge variant="default" className="shadow-lg">
                            AI đã xử lý
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </div>

                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-orange-600 dark:text-orange-400">
                      <strong>Lưu ý:</strong> Hãy tải ảnh về trước khi đóng cửa sổ. Đóng cửa sổ sẽ mất ảnh đã tạo!
                    </AlertDescription>
                  </Alert>

                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="outline"
                      onClick={handleClose}
                      className="flex-1"
                    >
                      <X className="w-4 h-4 mr-2" />
                      Đóng
                    </Button>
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
                      Tải về
                    </Button>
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
