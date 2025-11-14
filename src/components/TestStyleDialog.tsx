import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Textarea } from "@/components/ui/textarea";

interface TestStyleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stylePrompt: string;
  styleName: string;
  styleImageUrl: string;
}

export function TestStyleDialog({ open, onOpenChange, stylePrompt, styleName, styleImageUrl }: TestStyleDialogProps) {
  const { user } = useAuth();
  const [testImage, setTestImage] = useState<File | null>(null);
  const [testImagePreview, setTestImagePreview] = useState<string>("");
  const [resultImages, setResultImages] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [imageCount, setImageCount] = useState<1 | 3>(1);
  const [transformMode, setTransformMode] = useState<1 | 2>(2);
  const [extraPrompt, setExtraPrompt] = useState("");

  const handleTestImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn file ảnh hợp lệ');
      return;
    }

    setTestImage(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setTestImagePreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleRunTest = async () => {
    if (!testImage || !user) {
      toast.error('Vui lòng chọn ảnh để test');
      return;
    }

    setIsProcessing(true);
    setResultImages([]);
    
    try {
      // Upload test image to style-images bucket
      const fileExt = testImage.name.split('.').pop();
      const fileName = `${user.id}/test-${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('style-images')
        .upload(fileName, testImage);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('style-images')
        .getPublicUrl(fileName);

      // Process multiple images if requested
      const characterNote = "\n\n⚠️ GHI CHÚ QUAN TRỌNG: Lấy khuôn mặt và đặc điểm nhân vật từ IMAGE 1 (ảnh người dùng), áp dụng artistic style, lighting và composition từ IMAGE 2 (ảnh mẫu) một cách hài hòa và tự nhiên.";
      
      const fullPrompt = extraPrompt 
        ? `${stylePrompt}${characterNote}\n\nExtra instructions: ${extraPrompt}`
        : `${stylePrompt}${characterNote}`;

      const processPromises = Array.from({ length: imageCount }, async (_, index) => {
        const { data, error: invokeError } = await supabase.functions.invoke('process-image', {
          body: {
            imageUrl: publicUrl,
            referenceImage: styleImageUrl,
            operation: 'mimic-style',
            prompt: fullPrompt,
            options: {
              intensity: 100,
              transformMode: transformMode
            },
            language: 'vi'
          }
        });

        if (invokeError) {
          console.error(`Edge function error (image ${index + 1}):`, invokeError);
          throw new Error(`Lỗi xử lý ảnh ${index + 1}: ${invokeError.message || 'Không thể kết nối đến server'}`);
        }

        if (!data) {
          throw new Error(`Không nhận được phản hồi từ server cho ảnh ${index + 1}. Vui lòng thử lại.`);
        }

        if (data.error) {
          throw new Error(`Lỗi AI (ảnh ${index + 1}): ${data.error}`);
        }

        if (!data.processedImageUrl) {
          throw new Error(`AI không trả về ảnh ${index + 1}. Vui lòng kiểm tra lại prompt hoặc thử ảnh khác.`);
        }

        return data.processedImageUrl;
      });

      const results = await Promise.all(processPromises);
      setResultImages(results);
      toast.success(`Chạy thử thành công! Đã tạo ${imageCount} ảnh.`);
    } catch (error: any) {
      console.error('Test error details:', {
        error,
        message: error.message,
        stack: error.stack
      });
      
      // Determine user-friendly error message
      let userMessage = error.message || 'Lỗi khi chạy thử';
      
      // Check for specific error types
      if (error.message?.includes('insufficient_quota')) {
        userMessage = "Bạn đã hết quota. Vui lòng nạp thêm credits để tiếp tục.";
      } else if (error.message?.includes('timeout')) {
        userMessage = "Xử lý ảnh quá lâu. Vui lòng thử lại với ảnh nhỏ hơn.";
      } else if (error.message?.includes('upload')) {
        userMessage = "Không thể upload ảnh. Vui lòng kiểm tra kết nối và thử lại.";
      }
      
      toast.error(userMessage, {
        duration: 5000,
        description: "Nếu vấn đề tiếp tục, vui lòng liên hệ hỗ trợ."
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleClose = () => {
    setTestImage(null);
    setTestImagePreview("");
    setResultImages([]);
    setIsProcessing(false);
    setImageCount(1);
    setTransformMode(2);
    setExtraPrompt("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chạy thử phong cách: {styleName}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">Chọn ảnh để test</label>
            <div className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary transition-colors">
              <input
                type="file"
                accept="image/*"
                onChange={handleTestImageSelect}
                className="hidden"
                id="test-image-upload"
                disabled={isProcessing}
              />
              <label
                htmlFor="test-image-upload"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <Upload className="w-8 h-8 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Nhấn để chọn ảnh test
                </span>
              </label>
            </div>
          </div>

          {testImagePreview && (
            <div>
              <label className="text-sm font-medium mb-2 block">Số lượng ảnh muốn tạo</label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={imageCount === 1 ? "default" : "outline"}
                  onClick={() => setImageCount(1)}
                  disabled={isProcessing}
                  className="flex-1"
                >
                  Tạo 1 ảnh
                </Button>
                <Button
                  type="button"
                  variant={imageCount === 3 ? "default" : "outline"}
                  onClick={() => setImageCount(3)}
                  disabled={isProcessing}
                  className="flex-1"
                >
                  Tạo 3 ảnh
                </Button>
              </div>
            </div>
          )}

          {testImagePreview && (
            <>
              <div>
                <label className="text-sm font-medium mb-2 block">Chế độ Transform</label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={transformMode === 1 ? "default" : "outline"}
                    onClick={() => setTransformMode(1)}
                    disabled={isProcessing}
                    className="flex-1"
                  >
                    Mode 1: Giữ nền người dùng
                  </Button>
                  <Button
                    type="button"
                    variant={transformMode === 2 ? "default" : "outline"}
                    onClick={() => setTransformMode(2)}
                    disabled={isProcessing}
                    className="flex-1"
                  >
                    Mode 2: Dùng nền mẫu
                  </Button>
                </div>
              </div>

              <div>
                <label htmlFor="extraPrompt" className="text-sm font-medium mb-2 block">
                  Hướng dẫn thêm (tùy chọn)
                </label>
                <Textarea
                  id="extraPrompt"
                  value={extraPrompt}
                  onChange={(e) => setExtraPrompt(e.target.value)}
                  placeholder="Thêm hướng dẫn chi tiết về style, màu sắc, hay các yếu tố khác..."
                  className="min-h-[80px]"
                  disabled={isProcessing}
                />
              </div>
            </>
          )}

          {testImagePreview && (
            <div>
              <label className="text-sm font-medium mb-2 block">Ảnh gốc</label>
              <div className="relative">
                <img
                  src={testImagePreview}
                  alt="Test"
                  className="w-full h-64 object-contain border rounded-lg"
                />
                <Button
                  size="icon"
                  variant="destructive"
                  className="absolute top-2 right-2"
                  onClick={() => {
                    setTestImage(null);
                    setTestImagePreview("");
                    setResultImages([]);
                  }}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {resultImages.length > 0 && (
            <div>
              <label className="text-sm font-medium mb-2 block">
                Kết quả ({resultImages.length} ảnh)
              </label>
              <div className={`grid gap-4 ${resultImages.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
                {resultImages.map((img, index) => (
                  <div key={index} className="relative group">
                    <img
                      src={img}
                      alt={`Result ${index + 1}`}
                      className="w-full h-64 object-contain border rounded-lg"
                    />
                    <div className="absolute top-2 left-2 bg-background/80 px-2 py-1 rounded text-xs font-medium">
                      Ảnh {index + 1}
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = img;
                        link.download = `result-${index + 1}.png`;
                        link.click();
                      }}
                    >
                      Tải xuống
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Đóng
          </Button>
          <Button
            onClick={handleRunTest}
            disabled={!testImage || isProcessing}
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Đang xử lý...
              </>
            ) : (
              'Chạy thử'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
