import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Upload, Download, X, Play, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Progress } from "@/components/ui/progress";
import { compressImage } from "@/lib/imageUtils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface QueuedImage {
  id: string;
  file: File;
  preview: string;
  status: "pending" | "processing" | "completed" | "error";
  result?: string;
  error?: string;
  progress?: number;
}

const BATCH_OPERATIONS = {
  'bg-removal': { 
    vi: "Xóa nền", 
    en: "Background Removal",
    fn: "remove-background"
  },
  'enhance': { 
    vi: "Tăng cường chất lượng", 
    en: "Enhance Quality",
    fn: "process-image"
  },
  'variations': { 
    vi: "Tạo 1 biến thể", 
    en: "Generate Variation",
    fn: "generate-variations"
  },
};

export function BatchProcessing() {
  const { language } = useLanguage();
  const [queue, setQueue] = useState<QueuedImage[]>([]);
  const [selectedOperation, setSelectedOperation] = useState<string>("bg-removal");
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (files.length > 10) {
      toast.error(language === "vi" ? "Tối đa 10 ảnh" : "Maximum 10 images");
      return;
    }

    const newImages: QueuedImage[] = [];

    for (const file of files) {
      try {
        const reader = new FileReader();
        const preview = await new Promise<string>((resolve) => {
          reader.onloadend = async () => {
            const base64 = reader.result as string;
            const compressed = await compressImage(base64);
            resolve(compressed);
          };
          reader.readAsDataURL(file);
        });

        newImages.push({
          id: `${Date.now()}-${Math.random()}`,
          file,
          preview,
          status: "pending",
          progress: 0,
        });
      } catch (error) {
        console.error("Error processing file:", error);
      }
    }

    setQueue((prev) => [...prev, ...newImages]);
  };

  const processImage = async (image: QueuedImage) => {
    const operation = BATCH_OPERATIONS[selectedOperation as keyof typeof BATCH_OPERATIONS];
    
    try {
      let body: any = { imageUrl: image.preview };
      
      if (selectedOperation === 'variations') {
        body.count = 1;
        body.similarity = 'medium';
      } else if (selectedOperation === 'enhance') {
        body.operation = 'enhance';
      }

      const { data, error } = await supabase.functions.invoke(operation.fn, { body });

      if (error) throw error;

      // Extract result based on operation
      let result: string | undefined;
      if (selectedOperation === 'bg-removal') {
        result = data?.processedImageUrl;
      } else if (selectedOperation === 'variations') {
        result = data?.variations?.[0];
      } else {
        result = data?.resultImage || data?.processedUrl;
      }

      if (!result) {
        throw new Error("No result image");
      }

      return result;
    } catch (error: any) {
      throw error;
    }
  };

  const handleStartProcessing = async () => {
    if (queue.length === 0) {
      toast.error(language === "vi" ? "Vui lòng thêm ảnh" : "Please add images");
      return;
    }

    setIsProcessing(true);
    setCurrentIndex(0);

    for (let i = 0; i < queue.length; i++) {
      const image = queue[i];
      if (image.status !== "pending") continue;

      setCurrentIndex(i);
      
      // Update status to processing
      setQueue((prev) =>
        prev.map((item, idx) =>
          idx === i ? { ...item, status: "processing", progress: 0 } : item
        )
      );

      // Simulate progress
      const progressInterval = setInterval(() => {
        setQueue((prev) =>
          prev.map((item, idx) =>
            idx === i && item.progress !== undefined && item.progress < 90
              ? { ...item, progress: item.progress + 10 }
              : item
          )
        );
      }, 300);

      try {
        const result = await processImage(image);
        
        clearInterval(progressInterval);

        // Update status to completed
        setQueue((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, status: "completed", result, progress: 100 } : item
          )
        );
      } catch (error: any) {
        clearInterval(progressInterval);
        console.error(`Error processing image ${i + 1}:`, error);

        // Update status to error
        setQueue((prev) =>
          prev.map((item, idx) =>
            idx === i
              ? {
                  ...item,
                  status: "error",
                  error: error.message || "Processing failed",
                  progress: 0,
                }
              : item
          )
        );
      }

      // Small delay between images
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    setIsProcessing(false);
    
    const completed = queue.filter((img) => img.status === "completed").length;
    const failed = queue.filter((img) => img.status === "error").length;
    
    toast.success(
      language === "vi"
        ? `Hoàn thành: ${completed}, Thất bại: ${failed}`
        : `Completed: ${completed}, Failed: ${failed}`
    );
  };

  const handleDownloadAll = () => {
    const completed = queue.filter((img) => img.status === "completed" && img.result);
    
    completed.forEach((image, index) => {
      const link = document.createElement("a");
      link.href = image.result!;
      link.download = `batch-${index + 1}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
    
    toast.success(language === "vi" ? "Đã tải xuống tất cả" : "Downloaded all");
  };

  const handleRemoveImage = (id: string) => {
    setQueue((prev) => prev.filter((img) => img.id !== id));
  };

  const handleClear = () => {
    setQueue([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const completedCount = queue.filter((img) => img.status === "completed").length;
  const totalCredits = queue.length;

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="space-y-4">
          {/* Upload Section */}
          <div>
            <Label className="text-base font-semibold mb-3 block">
              {language === "vi" ? "Tải ảnh lên (tối đa 10)" : "Upload Images (max 10)"}
            </Label>
            <div className="relative">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFilesUpload}
                className="hidden"
                id="batch-image-upload"
                disabled={isProcessing}
              />
              <label
                htmlFor="batch-image-upload"
                className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
              >
                <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  {language === "vi" ? "Click để chọn nhiều ảnh" : "Click to select multiple images"}
                </p>
              </label>
            </div>
          </div>

          {/* Operation Selection */}
          {queue.length > 0 && (
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Chọn thao tác" : "Select Operation"}
              </Label>
              <Select value={selectedOperation} onValueChange={setSelectedOperation} disabled={isProcessing}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(BATCH_OPERATIONS).map(([key, { vi, en }]) => (
                    <SelectItem key={key} value={key}>
                      {language === "vi" ? vi : en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                {language === "vi"
                  ? `Sẽ tốn ${totalCredits} credits`
                  : `Will cost ${totalCredits} credits`}
              </p>
            </div>
          )}

          {/* Control Buttons */}
          {queue.length > 0 && (
            <div className="flex gap-2">
              <Button
                onClick={handleStartProcessing}
                disabled={isProcessing || queue.every((img) => img.status !== "pending")}
                className="flex-1"
                size="lg"
              >
                <Play className="w-4 h-4 mr-2" />
                {isProcessing
                  ? language === "vi"
                    ? "Đang xử lý..."
                    : "Processing..."
                  : language === "vi"
                  ? "Bắt đầu xử lý"
                  : "Start Processing"}
              </Button>
              {completedCount > 0 && (
                <Button variant="outline" onClick={handleDownloadAll} disabled={isProcessing}>
                  <Download className="w-4 h-4 mr-2" />
                  {language === "vi" ? "Tải tất cả" : "Download All"}
                </Button>
              )}
              <Button variant="outline" onClick={handleClear} disabled={isProcessing}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Queue Display */}
      {queue.length > 0 && (
        <Card className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">
                {language === "vi" ? "Hàng đợi" : "Queue"} ({completedCount}/{queue.length})
              </Label>
              {isProcessing && (
                <Badge variant="secondary">
                  {language === "vi" ? "Đang xử lý" : "Processing"} #{currentIndex + 1}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {queue.map((image, index) => (
                <div key={image.id} className="relative group">
                  <div className="aspect-square rounded-lg border border-border overflow-hidden bg-muted">
                    <img
                      src={image.result || image.preview}
                      alt={`Queue ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Status Overlay */}
                  <div className="absolute inset-0 bg-background/80 flex items-center justify-center">
                    {image.status === "pending" && (
                      <Badge variant="outline">{language === "vi" ? "Đang chờ" : "Pending"}</Badge>
                    )}
                    {image.status === "processing" && (
                      <div className="text-center w-full px-2">
                        <Loader2 className="w-6 h-6 mx-auto mb-2 animate-spin text-primary" />
                        <Progress value={image.progress} className="h-1" />
                      </div>
                    )}
                    {image.status === "completed" && (
                      <CheckCircle2 className="w-8 h-8 text-green-500" />
                    )}
                    {image.status === "error" && (
                      <AlertCircle className="w-8 h-8 text-destructive" />
                    )}
                  </div>

                  {/* Remove Button */}
                  {!isProcessing && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleRemoveImage(image.id)}
                      className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
