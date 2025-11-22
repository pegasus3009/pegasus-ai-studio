import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Upload, Download, X, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Progress } from "@/components/ui/progress";
import { compressImage } from "@/lib/imageUtils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";

const PLATFORM_PRESETS = {
  'instagram-square': { vi: 'Instagram Vuông (1:1)', en: 'Instagram Square (1:1)', ratio: '1:1' },
  'instagram-portrait': { vi: 'Instagram Dọc (4:5)', en: 'Instagram Portrait (4:5)', ratio: '4:5' },
  'instagram-story': { vi: 'Instagram Story (9:16)', en: 'Instagram Story (9:16)', ratio: '9:16' },
  'facebook-post': { vi: 'Facebook Post (1.91:1)', en: 'Facebook Post (1.91:1)', ratio: '1.91:1' },
  'facebook-cover': { vi: 'Facebook Cover (2.7:1)', en: 'Facebook Cover (2.7:1)', ratio: '2.7:1' },
  'twitter-post': { vi: 'Twitter/X Post (16:9)', en: 'Twitter/X Post (16:9)', ratio: '16:9' },
  'linkedin-post': { vi: 'LinkedIn Post (1.91:1)', en: 'LinkedIn Post (1.91:1)', ratio: '1.91:1' },
  'youtube-thumbnail': { vi: 'YouTube Thumbnail (16:9)', en: 'YouTube Thumbnail (16:9)', ratio: '16:9' },
  'tiktok': { vi: 'TikTok (9:16)', en: 'TikTok (9:16)', ratio: '9:16' },
  'custom': { vi: 'Tùy chỉnh', en: 'Custom', ratio: 'custom' },
};

export function SmartCropResize() {
  const { language, t } = useLanguage();
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [croppedImages, setCroppedImages] = useState<{ platform: string; url: string; ratio: string }[]>([]);
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(['instagram-square']);
  const [customWidth, setCustomWidth] = useState("");
  const [customHeight, setCustomHeight] = useState("");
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
        setCroppedImages([]);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      toast.error(language === "vi" ? "Không thể tải ảnh" : "Failed to load image");
    }
  };

  const handlePlatformToggle = (platform: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const handleCrop = async () => {
    if (!originalImage) {
      toast.error(language === "vi" ? "Vui lòng chọn ảnh" : "Please select an image");
      return;
    }

    if (selectedPlatforms.length === 0) {
      toast.error(language === "vi" ? "Vui lòng chọn ít nhất 1 platform" : "Please select at least 1 platform");
      return;
    }

    if (selectedPlatforms.includes('custom') && (!customWidth || !customHeight)) {
      toast.error(language === "vi" ? "Vui lòng nhập kích thước tùy chỉnh" : "Please enter custom dimensions");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    setCroppedImages([]);

    const totalPlatforms = selectedPlatforms.length;
    let completed = 0;

    try {
      const results = await Promise.all(
        selectedPlatforms.map(async (platform) => {
          try {
            const body: any = {
              imageUrl: originalImage,
              targetPlatform: platform,
            };

            if (platform === 'custom') {
              body.customWidth = parseInt(customWidth);
              body.customHeight = parseInt(customHeight);
            }

            const { data, error } = await supabase.functions.invoke("smart-crop", { body });

            if (error) throw error;

            if (!data?.croppedImageUrl) {
              throw new Error("No cropped image received");
            }

            completed++;
            setProgress((completed / totalPlatforms) * 100);

            return {
              platform,
              url: data.croppedImageUrl,
              ratio: data.ratio || PLATFORM_PRESETS[platform as keyof typeof PLATFORM_PRESETS]?.ratio || '',
            };
          } catch (error: any) {
            console.error(`Error cropping for ${platform}:`, error);
            return null;
          }
        })
      );

      const successfulResults = results.filter((r): r is NonNullable<typeof r> => r !== null);
      setCroppedImages(successfulResults);

      if (successfulResults.length > 0) {
        toast.success(
          language === "vi"
            ? `Đã crop ${successfulResults.length}/${totalPlatforms} ảnh!`
            : `Cropped ${successfulResults.length}/${totalPlatforms} images!`
        );
      } else {
        toast.error(language === "vi" ? "Không thể crop ảnh" : "Failed to crop images");
      }
    } catch (error: any) {
      console.error("Error in smart crop:", error);
      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể crop ảnh" : "Failed to crop images");
      }
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  const handleDownloadAll = () => {
    croppedImages.forEach((image, index) => {
      const link = document.createElement("a");
      link.href = image.url;
      link.download = `cropped-${image.platform}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
    toast.success(language === "vi" ? "Đã tải xuống tất cả" : "Downloaded all");
  };

  const handleReset = () => {
    setOriginalImage(null);
    setCroppedImages([]);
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
                  id="crop-image-upload"
                />
                <label
                  htmlFor="crop-image-upload"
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

            {originalImage && (
              <>
                {/* Platform Selection */}
                <div>
                  <Label className="text-sm font-medium mb-2 block">
                    {language === "vi" ? "Chọn nền tảng" : "Select Platforms"}
                  </Label>
                  <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                    {Object.entries(PLATFORM_PRESETS).map(([key, { vi, en }]) => (
                      <Button
                        key={key}
                        variant={selectedPlatforms.includes(key) ? "default" : "outline"}
                        size="sm"
                        onClick={() => handlePlatformToggle(key)}
                        disabled={isProcessing}
                        className="text-xs h-auto py-2 justify-start"
                      >
                        {language === "vi" ? vi : en}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Custom Dimensions */}
                {selectedPlatforms.includes('custom') && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="custom-width" className="text-xs">
                        {language === "vi" ? "Chiều rộng (px)" : "Width (px)"}
                      </Label>
                      <Input
                        id="custom-width"
                        type="number"
                        value={customWidth}
                        onChange={(e) => setCustomWidth(e.target.value)}
                        placeholder={t('smart_crop.width_placeholder')}
                        disabled={isProcessing}
                      />
                    </div>
                    <div>
                      <Label htmlFor="custom-height" className="text-xs">
                        {language === "vi" ? "Chiều cao (px)" : "Height (px)"}
                      </Label>
                      <Input
                        id="custom-height"
                        type="number"
                        value={customHeight}
                        onChange={(e) => setCustomHeight(e.target.value)}
                        placeholder={t('smart_crop.height_placeholder')}
                        disabled={isProcessing}
                      />
                    </div>
                  </div>
                )}

                {/* Crop Button */}
                <Button
                  onClick={handleCrop}
                  disabled={isProcessing || !originalImage || selectedPlatforms.length === 0}
                  className="w-full"
                  size="lg"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {isProcessing
                    ? language === "vi"
                      ? "Đang crop..."
                      : "Cropping..."
                    : language === "vi"
                    ? "Smart Crop"
                    : "Smart Crop"}
                </Button>
              </>
            )}
          </div>
        </Card>

        {/* Right Panel - Results */}
        <Card className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">
                {language === "vi" ? "Kết quả" : "Results"}
                {croppedImages.length > 0 && ` (${croppedImages.length})`}
              </Label>
              {croppedImages.length > 0 && (
                <Button variant="outline" size="sm" onClick={handleDownloadAll}>
                  <Download className="w-4 h-4 mr-1" />
                  {language === "vi" ? "Tải tất cả" : "Download All"}
                </Button>
              )}
            </div>

            {isProcessing ? (
              <div className="min-h-[400px] bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                <div className="text-center px-8 w-full max-w-xs">
                  <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                  <p className="text-sm font-medium text-foreground mb-2">
                    {language === "vi" ? "Đang crop cho các nền tảng..." : "Cropping for platforms..."}
                  </p>
                  <Progress value={progress} className="mb-2" />
                  <p className="text-xs text-muted-foreground">
                    {Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}
                  </p>
                </div>
              </div>
            ) : croppedImages.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {croppedImages.map((image, index) => (
                  <div key={index} className="group relative">
                    <div className="rounded-lg border border-border overflow-hidden bg-muted">
                      <img
                        src={image.url}
                        alt={`Cropped ${image.platform}`}
                        className="w-full h-auto"
                      />
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const link = document.createElement("a");
                        link.href = image.url;
                        link.download = `cropped-${image.platform}-${Date.now()}.png`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        toast.success(language === "vi" ? "Đã tải xuống" : "Downloaded");
                      }}
                      className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                    <Badge className="absolute top-2 left-2 text-xs">
                      {PLATFORM_PRESETS[image.platform as keyof typeof PLATFORM_PRESETS]?.[language] || image.platform}
                    </Badge>
                    <Badge variant="outline" className="absolute top-2 right-2 text-xs">
                      {image.ratio}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="min-h-[400px] bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                <div className="text-center text-muted-foreground">
                  <Upload className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="text-sm">
                    {language === "vi" ? "Chọn ảnh và platforms để crop" : "Select image and platforms to crop"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
