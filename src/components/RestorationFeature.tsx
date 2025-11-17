import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Upload, Wand2, Download, ImageIcon, Sparkles, Share2 } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { ImageCropDialog } from "@/components/ImageCropDialog";
import { ImageAdjustmentPanel, AdjustmentParams } from "@/components/ImageAdjustmentPanel";
import { compressImage, autoResizeIfNeeded } from "@/lib/imageUtils";
import { ImageCompressionProgress } from "@/components/ImageCompressionProgress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";

export function RestorationFeature() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [originalImage, setOriginalImage] = useState<string | null>(() => {
    return sessionStorage.getItem('restoration_original') || null;
  });
  const [restoredImage, setRestoredImage] = useState<string | null>(() => {
    return sessionStorage.getItem('restoration_restored') || null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [restoreOptions, setRestoreOptions] = useState(() => {
    const saved = sessionStorage.getItem('restoration_options');
    return saved ? JSON.parse(saved) : {
      colorize: true,
      smooth: true,
      contrast: true,
      sharpen: true,
      fixDefects: true,
      fixBackground: true,
      enhanceContext: true
    };
  });
  const [promptNotes, setPromptNotes] = useState<string>(() => {
    return sessionStorage.getItem('restoration_prompt_notes') || '';
  });
  const [showCropDialog, setShowCropDialog] = useState(false);
  const [tempUploadedImage, setTempUploadedImage] = useState<string | null>(null);
  const [adjustedVersions, setAdjustedVersions] = useState<Array<{ id: string; imageUrl: string; params: AdjustmentParams }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [compressionProgress, setCompressionProgress] = useState(0);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressingFileName, setCompressingFileName] = useState("");

  useEffect(() => {
    if (originalImage) {
      sessionStorage.setItem('restoration_original', originalImage);
    } else {
      sessionStorage.removeItem('restoration_original');
    }
  }, [originalImage]);

  useEffect(() => {
    if (restoredImage) {
      sessionStorage.setItem('restoration_restored', restoredImage);
    } else {
      sessionStorage.removeItem('restoration_restored');
    }
  }, [restoredImage]);

  useEffect(() => {
    sessionStorage.setItem('restoration_options', JSON.stringify(restoreOptions));
  }, [restoreOptions]);

  useEffect(() => {
    sessionStorage.setItem('restoration_prompt_notes', promptNotes);
  }, [promptNotes]);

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
        setTempUploadedImage(imageData);
        setShowCropDialog(true);
      } catch (error) {
        setIsCompressing(false);
        toast.error("Không thể xử lý ảnh. Vui lòng thử lại.");
      }
    }
  };

  const handleCropConfirm = (croppedImageUrl: string) => {
    setOriginalImage(croppedImageUrl);
    setRestoredImage(null);
    setAdjustedVersions([]);
    setShowCropDialog(false);
    setTempUploadedImage(null);
    toast.success("Ảnh đã được tải lên thành công!");
  };

  const handleRestore = async () => {
    if (!originalImage) return;
    
    setIsProcessing(true);
    setProgress(0);
    toast.info("AI restoration in progress...");
    
    try {
      setProgress(10);
      const compressedImage = await compressImage(originalImage, 2, 2048);
      setProgress(20);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to use photo restoration");
        navigate("/auth");
        return;
      }

      setProgress(30);
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: compressedImage,
          operation: 'restore',
          options: restoreOptions,
          promptNotes: promptNotes.trim() || undefined
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      setProgress(60);

      if (error) {
        console.error('Restoration error:', error);
        throw error;
      }

      setProgress(90);

      if (data?.processedImageUrl) {
        setProgress(100);
        setRestoredImage(data.processedImageUrl);
        
        // Show provider info
        const providerMsg = data.provider === 'openai' ? ' (OpenAI)' : '';
        
        if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
          toast.success(`Khôi phục thành công${providerMsg}! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`);
        } else if (data.isPremium) {
          toast.success(`Khôi phục thành công${providerMsg}! (Premium - Không giới hạn)`);
        } else {
          toast.success(`Khôi phục thành công${providerMsg}!`);
        }
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      console.error('Restoration error:', error);
      const errorMsg = error?.message || String(error);
      const lower = errorMsg.toLowerCase();
      
      if (lower.includes('giới hạn') && lower.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else if (lower.includes('451') || lower.includes('bị chặn') || lower.includes('not available')) {
        // Regional restriction error - show specific message with updated solutions
        setErrorMessage(
          "⚠️ Tính năng khôi phục ảnh AI hiện bị chặn bởi nhà cung cấp (Google) ở khu vực của bạn.\n\n" +
          "🔧 Giải pháp đề xuất:\n\n" +
          "1️⃣ Liên hệ admin để cấu hình OpenAI API key → Hệ thống sẽ tự động fallback sang OpenAI khi Google bị chặn\n\n" +
          "2️⃣ Sử dụng VPN kết nối đến US/EU để truy cập Google AI\n\n" +
          "3️⃣ Chuyển sang tab 'Tạo ảnh' - có hỗ trợ OpenAI fallback tự động cho khu vực bị chặn"
        );
        setErrorDialogOpen(true);
      } else {
        // Show error dialog for all other errors
        let friendlyMessage = "Rất tiếc, hệ thống đang gặp sự cố khi khôi phục ảnh của bạn. ";
        
        if (lower.includes('timeout') || lower.includes('quá lâu') || lower.includes('timed out')) {
          friendlyMessage += "Quá trình xử lý mất quá nhiều thời gian. ";
        } else if (lower.includes('503') || lower.includes('unavailable') || lower.includes('quá tải')) {
          friendlyMessage += "Dịch vụ đang quá tải. ";
        } else if (lower.includes('network') || lower.includes('connection') || lower.includes('kết nối')) {
          friendlyMessage += "Có vấn đề về kết nối mạng. ";
        } else if (lower.includes('rate limit') || lower.includes('429')) {
          friendlyMessage += "Hệ thống đang xử lý quá nhiều yêu cầu. ";
        } else if (lower.includes('credits') || lower.includes('402')) {
          friendlyMessage += "Hết credit AI. ";
        }
        
        friendlyMessage += "Vui lòng thử lại sau vài phút hoặc sử dụng ảnh nhỏ hơn.";
        
        setErrorMessage(friendlyMessage);
        setErrorDialogOpen(true);
      }
    } finally {
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        id="restoration-file-input"
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="sr-only"
      />
      {!originalImage ? (
        <Card className="p-12 text-center bg-gradient-card border-2 border-dashed border-primary/30 animate-slide-up">
          <Upload className="w-16 h-16 mx-auto mb-6 text-primary" />
          <h2 className="text-2xl font-bold mb-3">Upload Old Photo</h2>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Choose a photo that needs restoration. We'll automatically fix scratches, color fading, and other damage.
          </p>
          
          <label htmlFor="restoration-file-input" className="inline-block">
            <Button size="lg" className="bg-gradient-primary pointer-events-none" asChild>
              <span className="cursor-pointer pointer-events-auto">
                <Upload className="w-5 h-5 mr-2" />
                Select Photo
              </span>
            </Button>
          </label>
        </Card>
      ) : (
        <div className="space-y-6 animate-fade-in">
          <Card className="p-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-primary" />
              Tùy chọn khôi phục
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="colorize" 
                  checked={restoreOptions.colorize}
                  onCheckedChange={(checked) => 
                    setRestoreOptions(prev => ({ ...prev, colorize: checked as boolean }))
                  }
                />
                <Label htmlFor="colorize" className="cursor-pointer">
                  Tô màu ảnh trắng đen (tự nhiên)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="smooth" 
                  checked={restoreOptions.smooth}
                  onCheckedChange={(checked) => 
                    setRestoreOptions(prev => ({ ...prev, smooth: checked as boolean }))
                  }
                />
                <Label htmlFor="smooth" className="cursor-pointer">
                  Làm mịn & giảm nhiễu
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="contrast" 
                  checked={restoreOptions.contrast}
                  onCheckedChange={(checked) => 
                    setRestoreOptions(prev => ({ ...prev, contrast: checked as boolean }))
                  }
                />
                <Label htmlFor="contrast" className="cursor-pointer">
                  Tăng tương phản
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="sharpen" 
                  checked={restoreOptions.sharpen}
                  onCheckedChange={(checked) => 
                    setRestoreOptions(prev => ({ ...prev, sharpen: checked as boolean }))
                  }
                />
                <Label htmlFor="sharpen" className="cursor-pointer">
                  Tăng độ sắc nét
                </Label>
              </div>
              <div className="flex items-center space-x-2 sm:col-span-2">
                <Checkbox 
                  id="fixDefects" 
                  checked={restoreOptions.fixDefects}
                  onCheckedChange={(checked) => 
                    setRestoreOptions(prev => ({ ...prev, fixDefects: checked as boolean }))
                  }
                />
                <Label htmlFor="fixDefects" className="cursor-pointer">
                  Tự động sửa vết xước, rách, phai màu
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="fixBackground" 
                  checked={restoreOptions.fixBackground}
                  onCheckedChange={(checked) => 
                    setRestoreOptions(prev => ({ ...prev, fixBackground: checked as boolean }))
                  }
                />
                <Label htmlFor="fixBackground" className="cursor-pointer">
                  Khôi phục & làm sạch nền
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="enhanceContext" 
                  checked={restoreOptions.enhanceContext}
                  onCheckedChange={(checked) => 
                    setRestoreOptions(prev => ({ ...prev, enhanceContext: checked as boolean }))
                  }
                />
                <Label htmlFor="enhanceContext" className="cursor-pointer">
                  Cải thiện bối cảnh & ánh sáng
                </Label>
              </div>
            </div>

            {/* Prompt Notes */}
            <div className="mt-4 space-y-2">
              <Label htmlFor="promptNotes" className="text-sm font-medium">
                {t('restoration.prompt_notes.label')}
              </Label>
              <Textarea
                id="promptNotes"
                placeholder={t('restoration.prompt_notes.placeholder')}
                value={promptNotes}
                onChange={(e) => setPromptNotes(e.target.value)}
                className="min-h-[80px] resize-none"
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">
                {t('restoration.prompt_notes.hint')}
              </p>
            </div>
          </Card>

          <div className="grid md:grid-cols-2 gap-6">
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <ImageIcon className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">Original</span>
              </div>
              <div className="aspect-square bg-muted rounded-lg overflow-hidden">
                <img
                  src={originalImage}
                  alt="Original"
                  className="w-full h-full object-cover"
                />
              </div>
            </Card>

            <Card className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <Wand2 className="w-4 h-4 text-primary" />
                <span className="text-sm font-medium text-primary">Restored</span>
              </div>
              <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border overflow-hidden relative">
                {isProcessing ? (
                  <div className="w-full h-full animate-fade-in">
                    <Skeleton className="w-full h-full rounded-lg" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center px-8 w-full max-w-xs">
                        <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                        <p className="text-sm font-medium text-foreground mb-2">Đang khôi phục...</p>
                        <Progress value={progress} className="mb-2" />
                        <p className="text-xs text-muted-foreground">{Math.round(progress)}% hoàn thành</p>
                      </div>
                    </div>
                  </div>
                ) : restoredImage ? (
                  <img
                    src={restoredImage}
                    alt="Restored"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center text-muted-foreground p-8">
                    <Wand2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p className="text-sm">Click Restore to begin</p>
                  </div>
                )}
              </div>
            </Card>
          </div>

          <div className="flex flex-wrap gap-3 justify-center">
            <Button
              onClick={handleRestore}
              disabled={isProcessing}
              size="lg"
              className="bg-gradient-primary"
            >
              <Wand2 className="w-5 h-5 mr-2" />
              {isProcessing ? "Processing..." : restoredImage ? "Tạo lại" : "Restore Photo"}
            </Button>
            
            <Button
              variant="outline"
              size="lg"
              disabled={!restoredImage}
              onClick={() => {
                const link = document.createElement("a");
                link.href = restoredImage!;
                link.download = `pegasus-restored-${Date.now()}.png`;
                link.click();
                toast.success("Đã tải ảnh về!");
              }}
            >
              <Download className="w-5 h-5 mr-2" />
              Tải về
            </Button>
            
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setOriginalImage(null);
                setRestoredImage(null);
              }}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      <ImageCropDialog
        open={showCropDialog}
        imageUrl={tempUploadedImage || ""}
        onConfirm={handleCropConfirm}
        onClose={() => {
          setShowCropDialog(false);
          setTempUploadedImage(null);
        }}
      />

      <Dialog open={errorDialogOpen} onOpenChange={setErrorDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>⚠️ Lỗi khôi phục ảnh</DialogTitle>
            <DialogDescription className="space-y-3 pt-2">
              <div className="text-foreground whitespace-pre-line">{errorMessage}</div>
              <div className="text-sm text-muted-foreground">
                <div className="mb-2">Nếu lỗi vẫn tiếp diễn, vui lòng thử:</div>
                <ul className="list-disc list-inside space-y-1">
                  <li>Sử dụng ảnh có kích thước nhỏ hơn</li>
                  <li>Bỏ bớt một số tùy chọn khôi phục</li>
                  <li>Thử lại vào thời điểm khác trong ngày</li>
                </ul>
              </div>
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
    </>
  );
}
