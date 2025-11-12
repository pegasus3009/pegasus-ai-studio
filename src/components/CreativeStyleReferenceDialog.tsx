import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Upload, Loader2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

interface CreativeStyleReferenceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  styleName: string;
  stylePrompt: string;
  onProcessStart: (referenceImage: string, prompt: string) => void;
}

export function CreativeStyleReferenceDialog({
  open,
  onOpenChange,
  styleName,
  stylePrompt,
  onProcessStart
}: CreativeStyleReferenceDialogProps) {
  const { user } = useAuth();
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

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

  const handleContinue = () => {
    if (!referenceImage) {
      toast.error("Vui lòng upload ảnh tham chiếu");
      return;
    }

    setIsProcessing(true);
    onProcessStart(referenceImage, stylePrompt);
    
    // Close dialog after a short delay to show processing started
    setTimeout(() => {
      handleClose();
    }, 1500);
  };

  const handleClose = () => {
    if (isProcessing) return; // Prevent closing while processing
    setReferenceImage(null);
    setReferenceFile(null);
    setIsProcessing(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Upload ảnh tham chiếu</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm">
              <span className="font-medium">Phong cách: </span>
              {styleName}
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Upload ảnh của bạn để thay thế nhân vật trong mẫu phong cách này
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Ảnh tham chiếu của bạn</label>
            <div className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary transition-colors">
              <input
                type="file"
                accept="image/*"
                onChange={handleReferenceImageSelect}
                className="hidden"
                id="reference-image-upload"
              />
              <label
                htmlFor="reference-image-upload"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <Upload className="w-8 h-8 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  {referenceFile ? referenceFile.name : "Nhấn để chọn ảnh"}
                </span>
              </label>
            </div>
          </div>

          {referenceImage && (
            <div className="relative border rounded-lg overflow-hidden">
              <img
                src={referenceImage}
                alt="Reference"
                className="w-full h-auto max-h-96 object-contain"
              />
            </div>
          )}

          <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
            <p className="text-xs text-blue-800 dark:text-blue-200">
              <strong>Lưu ý:</strong> Ảnh tham chiếu của bạn sẽ được sử dụng để thay thế nhân vật trong mẫu phong cách, 
              giữ nguyên bối cảnh và phong cách nghệ thuật từ mẫu gốc.
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              onClick={handleClose}
              className="flex-1"
              disabled={isProcessing}
            >
              Hủy
            </Button>
            <Button
              onClick={handleContinue}
              disabled={!referenceImage || isProcessing}
              className="flex-1"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                <>
                  Tiếp tục
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
