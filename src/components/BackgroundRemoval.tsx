import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Upload, Download, X, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Progress } from "@/components/ui/progress";
import { ResultImageViewer } from "@/components/ResultImageViewer";
import { compressImage } from "@/lib/imageUtils";

const BACKGROUND_PRESETS = {
  vi: [
    { id: "transparent", label: "Trong suốt", value: "" },
    { id: "white", label: "Nền trắng", value: "plain white background" },
    { id: "gradient", label: "Gradient đẹp", value: "beautiful gradient background" },
    { id: "blur", label: "Blur nghệ thuật", value: "artistic blurred background" },
    { id: "nature", label: "Thiên nhiên", value: "beautiful natural outdoor background" },
    { id: "studio", label: "Studio", value: "professional studio background with soft lighting" },
  ],
  en: [
    { id: "transparent", label: "Transparent", value: "" },
    { id: "white", label: "White", value: "plain white background" },
    { id: "gradient", label: "Gradient", value: "beautiful gradient background" },
    { id: "blur", label: "Artistic Blur", value: "artistic blurred background" },
    { id: "nature", label: "Nature", value: "beautiful natural outdoor background" },
    { id: "studio", label: "Studio", value: "professional studio background with soft lighting" },
  ],
};

export function BackgroundRemoval() {
  const { language } = useLanguage();
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [selectedPreset, setSelectedPreset] = useState("");
  const [customBackground, setCustomBackground] = useState("");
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
        // Compress if needed
        const compressed = await compressImage(base64);
        setOriginalImage(compressed);
        setProcessedImage(null);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      toast.error(language === "vi" ? "Không thể tải ảnh" : "Failed to load image");
    }
  };

  const handleProcess = async () => {
    if (!originalImage) {
      toast.error(language === "vi" ? "Vui lòng chọn ảnh" : "Please select an image");
      return;
    }

    setIsProcessing(true);
    setProgress(0);

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + 10;
      });
    }, 500);

    try {
      const backgroundValue = customBackground || selectedPreset;

      const { data, error } = await supabase.functions.invoke("remove-background", {
        body: {
          imageUrl: originalImage,
          replaceWith: backgroundValue || undefined,
        },
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.processedImageUrl) {
        setProcessedImage(data.processedImageUrl);
        toast.success(
          language === "vi" ? "Xử lý thành công!" : "Processing completed successfully!"
        );
      } else {
        throw new Error("No processed image received");
      }
    } catch (error: any) {
      console.error("Error processing background:", error);
      clearInterval(progressInterval);

      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể xử lý ảnh" : "Failed to process image");
      }
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  const handleDownload = () => {
    if (!processedImage) return;

    const link = document.createElement("a");
    link.href = processedImage;
    link.download = `background-removed-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(language === "vi" ? "Đã tải xuống" : "Downloaded");
  };

  const handleReset = () => {
    setOriginalImage(null);
    setProcessedImage(null);
    setSelectedPreset("");
    setCustomBackground("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const presets = BACKGROUND_PRESETS[language];

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Left Panel - Controls */}
      <div className="space-y-6">
        <Card className="p-6">
          <div className="space-y-4">
            {/* Upload Section */}
            <div>
              <Label className="text-base font-semibold mb-3 block">
                {language === "vi" ? "Tải ảnh lên" : "Upload Image"}
              </Label>
              <div className="relative">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                  id="bg-image-upload"
                />
                <label
                  htmlFor="bg-image-upload"
                  className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                >
                  <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {language === "vi" ? "Click để chọn ảnh" : "Click to select image"}
                  </p>
                </label>
              </div>

              {originalImage && (
                <div className="relative mt-4">
                  <img
                    src={originalImage}
                    alt="Original"
                    className="w-full rounded-lg border border-border"
                  />
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleReset}
                    className="absolute top-2 right-2"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>

            {/* Background Presets */}
            {originalImage && (
              <>
                <div>
                  <Label className="text-base font-semibold mb-3 block">
                    {language === "vi" ? "Nền mẫu" : "Background Presets"}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {presets.map((preset) => (
                      <Button
                        key={preset.id}
                        variant={selectedPreset === preset.value ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          setSelectedPreset(preset.value);
                          setCustomBackground("");
                        }}
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Custom Background */}
                <div>
                  <Label htmlFor="custom-bg" className="text-sm font-medium mb-2 block">
                    {language === "vi" ? "Hoặc mô tả nền tùy chỉnh" : "Or custom background description"}
                  </Label>
                  <Input
                    id="custom-bg"
                    value={customBackground}
                    onChange={(e) => {
                      setCustomBackground(e.target.value);
                      setSelectedPreset("");
                    }}
                    placeholder={
                      language === "vi"
                        ? "VD: Bãi biển hoàng hôn đẹp"
                        : "E.g: Beautiful sunset beach"
                    }
                  />
                </div>

                {/* Process Button */}
                <Button
                  onClick={handleProcess}
                  disabled={isProcessing || !originalImage}
                  className="w-full"
                  size="lg"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {isProcessing
                    ? language === "vi"
                      ? "Đang xử lý..."
                      : "Processing..."
                    : language === "vi"
                    ? "Xử lý nền"
                    : "Process Background"}
                </Button>
              </>
            )}
          </div>
        </Card>
      </div>

      {/* Right Panel - Result */}
      <Card className="p-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-base font-semibold">
              {language === "vi" ? "Kết quả" : "Result"}
            </Label>
            {processedImage && (
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="w-4 h-4 mr-1" />
                {language === "vi" ? "Tải xuống" : "Download"}
              </Button>
            )}
          </div>

          {isProcessing ? (
            <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
              <div className="text-center px-8 w-full max-w-xs">
                <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                <p className="text-sm font-medium text-foreground mb-2">
                  {language === "vi" ? "Đang xử lý nền..." : "Processing background..."}
                </p>
                <Progress value={progress} className="mb-2" />
                <p className="text-xs text-muted-foreground">
                  {Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}
                </p>
              </div>
            </div>
          ) : processedImage && originalImage ? (
            <ResultImageViewer originalImage={originalImage} resultImage={processedImage} />
          ) : (
            <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
              <div className="text-center text-muted-foreground">
                <Upload className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">
                  {language === "vi" ? "Chọn ảnh và xử lý" : "Select image and process"}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
