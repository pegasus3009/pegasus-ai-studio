import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

interface TestStyleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stylePrompt: string;
  styleName: string;
}

export function TestStyleDialog({ open, onOpenChange, stylePrompt, styleName }: TestStyleDialogProps) {
  const { user } = useAuth();
  const [testImage, setTestImage] = useState<File | null>(null);
  const [testImagePreview, setTestImagePreview] = useState<string>("");
  const [resultImage, setResultImage] = useState<string>("");
  const [isProcessing, setIsProcessing] = useState(false);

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

      // Process with style - use customPrompt field for apply-style operation
      const { data, error: invokeError } = await supabase.functions.invoke('process-image', {
        body: {
          imageUrl: publicUrl,
          operation: 'apply-style',
          customPrompt: stylePrompt,
          language: 'vi'
        }
      });

      if (invokeError) {
        console.error('Edge function error:', invokeError);
        throw new Error(`Lỗi xử lý: ${invokeError.message || 'Không thể kết nối đến server'}`);
      }

      if (!data) {
        throw new Error('Không nhận được phản hồi từ server. Vui lòng thử lại.');
      }

      console.log('Process result:', data);

      if (data.error) {
        throw new Error(`Lỗi AI: ${data.error}`);
      }

      if (data.processedImageUrl) {
        setResultImage(data.processedImageUrl);
        toast.success('Chạy thử thành công!');
      } else {
        throw new Error('AI không trả về ảnh. Vui lòng kiểm tra lại prompt hoặc thử ảnh khác.');
      }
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
    setResultImage("");
    setIsProcessing(false);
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

          <div className="grid grid-cols-2 gap-4">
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
                      setResultImage("");
                    }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}

            {resultImage && (
              <div>
                <label className="text-sm font-medium mb-2 block">Kết quả</label>
                <img
                  src={resultImage}
                  alt="Result"
                  className="w-full h-64 object-contain border rounded-lg"
                />
              </div>
            )}
          </div>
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
