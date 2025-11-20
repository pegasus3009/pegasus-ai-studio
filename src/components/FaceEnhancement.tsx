import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Upload, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Progress } from "@/components/ui/progress";
import { compressImage } from "@/lib/imageUtils";
import { ResultImageViewer } from "./ResultImageViewer";

const ENHANCEMENT_TYPES = {
  general: { vi: "Tổng thể", en: "General" },
  skin: { vi: "Da mặt", en: "Skin" },
  eyes: { vi: "Mắt", en: "Eyes" },
  teeth: { vi: "Răng", en: "Teeth" },
  lighting: { vi: "Ánh sáng", en: "Lighting" },
};

export function FaceEnhancement() {
  const { language } = useLanguage();
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [enhancedImage, setEnhancedImage] = useState<string | null>(null);
  const [enhancementType, setEnhancementType] = useState<keyof typeof ENHANCEMENT_TYPES>("general");
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = reader.result as string;
        const compressed = await compressImage(base64);
        setOriginalImage(compressed);
        setEnhancedImage(null);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      toast.error(language === "vi" ? "Không thể tải ảnh" : "Failed to load image");
    }
  };

  const handleEnhance = async () => {
    if (!originalImage) {
      toast.error(language === "vi" ? "Vui lòng chọn ảnh" : "Please select an image");
      return;
    }

    setIsProcessing(true);
    setProgress(0);

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 85) {
          clearInterval(progressInterval);
          return 85;
        }
        return prev + 5;
      });
    }, 800);

    try {
      const { data, error } = await supabase.functions.invoke("detect-faces", {
        body: {
          imageUrl: originalImage,
          enhancementType,
        },
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.enhancedImage) {
        setEnhancedImage(data.enhancedImage);
        toast.success(
          language === "vi" ? "Đã nâng cấp chân dung!" : "Portrait enhanced!"
        );
      } else {
        throw new Error("No enhanced image received");
      }
    } catch (error: any) {
      console.error("Error enhancing face:", error);
      clearInterval(progressInterval);

      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể nâng cấp" : "Failed to enhance");
      }
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  const handleDownload = () => {
    if (!enhancedImage) return;
    const link = document.createElement("a");
    link.href = enhancedImage;
    link.download = `enhanced-portrait-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(language === "vi" ? "Đã tải xuống" : "Downloaded");
  };

  const handleReset = () => {
    setOriginalImage(null);
    setEnhancedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-[400px_1fr] gap-6">
        {/* Left Panel - Controls */}
        <Card className="p-6 h-fit">
          <div className="space-y-4">
            {/* Upload */}
            <div>
              <Label className="text-base font-semibold mb-3 block">
                {language === "vi" ? "Tải ảnh chân dung" : "Upload Portrait"}
              </Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                id="face-upload"
              />
              <label
                htmlFor="face-upload"
                className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
              >
                <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  {language === "vi" ? "Click để chọn ảnh" : "Click to select image"}
                </p>
              </label>
            </div>

            {originalImage && (
              <>
                {/* Enhancement Type */}
                <div>
                  <Label className="text-sm font-medium mb-2 block">
                    {language === "vi" ? "Kiểu nâng cấp" : "Enhancement Type"}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(ENHANCEMENT_TYPES) as Array<keyof typeof ENHANCEMENT_TYPES>).map(
                      (type) => (
                        <Button
                          key={type}
                          variant={enhancementType === type ? "default" : "outline"}
                          size="sm"
                          onClick={() => setEnhancementType(type)}
                          disabled={isProcessing}
                          className="text-xs"
                        >
                          {ENHANCEMENT_TYPES[type][language]}
                        </Button>
                      )
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2">
                  <Button
                    onClick={handleEnhance}
                    disabled={isProcessing}
                    className="w-full"
                    size="lg"
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    {isProcessing
                      ? language === "vi"
                        ? "Đang xử lý..."
                        : "Processing..."
                      : language === "vi"
                      ? "Nâng cấp"
                      : "Enhance"}
                  </Button>

                  <Button
                    variant="outline"
                    onClick={handleReset}
                    className="w-full"
                  >
                    {language === "vi" ? "Tải ảnh khác" : "Upload Another"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </Card>

        {/* Right Panel - Results */}
        <Card className="p-6">
          {isProcessing ? (
            <div className="min-h-[500px] bg-gradient-card rounded-lg flex items-center justify-center border border-border">
              <div className="text-center px-8 w-full max-w-xs">
                <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                <p className="text-sm font-medium text-foreground mb-2">
                  {language === "vi" ? "Đang nâng cấp chân dung..." : "Enhancing portrait..."}
                </p>
                <Progress value={progress} className="mb-2" />
                <p className="text-xs text-muted-foreground">
                  {Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}
                </p>
              </div>
            </div>
          ) : originalImage && enhancedImage ? (
            <ResultImageViewer
              originalImage={originalImage}
              resultImage={enhancedImage}
              onDownload={handleDownload}
            />
          ) : originalImage ? (
            <div className="space-y-4">
              <Label className="text-base font-semibold">
                {language === "vi" ? "Ảnh gốc" : "Original Image"}
              </Label>
              <img
                src={originalImage}
                alt="Original"
                className="w-full rounded-lg border border-border"
              />
            </div>
          ) : (
            <div className="min-h-[500px] bg-gradient-card rounded-lg flex items-center justify-center border border-border">
              <div className="text-center text-muted-foreground">
                <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">
                  {language === "vi"
                    ? "Chọn ảnh để bắt đầu nâng cấp"
                    : "Select an image to start enhancing"}
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
