import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Upload, Sparkles, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Progress } from "@/components/ui/progress";
import { compressImage } from "@/lib/imageUtils";
import { ResultImageViewer } from "./ResultImageViewer";

const ART_STYLES = [
  { id: "realistic", name: { vi: "Thực tế", en: "Realistic" }, description: "Photorealistic rendering" },
  { id: "anime", name: { vi: "Anime", en: "Anime" }, description: "Japanese anime style" },
  { id: "oil", name: { vi: "Sơn dầu", en: "Oil Painting" }, description: "Classical oil painting" },
  { id: "watercolor", name: { vi: "Màu nước", en: "Watercolor" }, description: "Soft watercolor" },
  { id: "sketch", name: { vi: "Phác thảo", en: "Sketch" }, description: "Hand-drawn sketch" },
  { id: "cartoon", name: { vi: "Hoạt hình", en: "Cartoon" }, description: "Cartoon style" },
  { id: "cyberpunk", name: { vi: "Cyberpunk", en: "Cyberpunk" }, description: "Futuristic cyberpunk" },
  { id: "vintage", name: { vi: "Cổ điển", en: "Vintage" }, description: "Vintage retro style" },
];

export function ArtStyleMixer() {
  const { language } = useLanguage();
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [mixedImage, setMixedImage] = useState<string | null>(null);
  const [selectedStyles, setSelectedStyles] = useState<{ [key: string]: number }>({});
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
        setMixedImage(null);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      toast.error(language === "vi" ? "Không thể tải ảnh" : "Failed to load image");
    }
  };

  const toggleStyle = (styleId: string) => {
    setSelectedStyles((prev) => {
      const newStyles = { ...prev };
      if (newStyles[styleId]) {
        delete newStyles[styleId];
      } else {
        newStyles[styleId] = 50; // Default intensity
      }
      return newStyles;
    });
  };

  const updateIntensity = (styleId: string, value: number[]) => {
    setSelectedStyles((prev) => ({
      ...prev,
      [styleId]: value[0],
    }));
  };

  const handleMix = async () => {
    if (!originalImage) {
      toast.error(language === "vi" ? "Vui lòng chọn ảnh" : "Please select an image");
      return;
    }

    const activeStyles = Object.keys(selectedStyles);
    if (activeStyles.length === 0) {
      toast.error(
        language === "vi"
          ? "Vui lòng chọn ít nhất một phong cách"
          : "Please select at least one style"
      );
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
    }, 1000);

    try {
      const styles = activeStyles.map((id) => {
        const style = ART_STYLES.find((s) => s.id === id);
        return {
          name: style?.name[language],
          description: style?.description,
          intensity: selectedStyles[id],
        };
      });

      const { data, error } = await supabase.functions.invoke("mix-art-styles", {
        body: {
          imageUrl: originalImage,
          styles,
        },
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.mixedImage) {
        setMixedImage(data.mixedImage);
        toast.success(
          language === "vi" ? "Đã trộn phong cách!" : "Styles mixed!"
        );
      } else {
        throw new Error("No mixed image received");
      }
    } catch (error: any) {
      console.error("Error mixing styles:", error);
      clearInterval(progressInterval);

      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể trộn phong cách" : "Failed to mix styles");
      }
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  const handleDownload = () => {
    if (!mixedImage) return;
    const link = document.createElement("a");
    link.href = mixedImage;
    link.download = `mixed-styles-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(language === "vi" ? "Đã tải xuống" : "Downloaded");
  };

  const handleReset = () => {
    setOriginalImage(null);
    setMixedImage(null);
    setSelectedStyles({});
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
                {language === "vi" ? "Tải ảnh lên" : "Upload Image"}
              </Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                id="style-mixer-upload"
              />
              <label
                htmlFor="style-mixer-upload"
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
                {/* Style Selection */}
                <div>
                  <Label className="text-sm font-medium mb-3 block">
                    {language === "vi" ? "Chọn phong cách để trộn" : "Select Styles to Mix"}
                  </Label>
                  <div className="space-y-3">
                    {ART_STYLES.map((style) => (
                      <div key={style.id} className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id={style.id}
                            checked={!!selectedStyles[style.id]}
                            onCheckedChange={() => toggleStyle(style.id)}
                            disabled={isProcessing}
                          />
                          <label
                            htmlFor={style.id}
                            className="text-sm font-medium cursor-pointer flex-1"
                          >
                            {style.name[language]}
                          </label>
                        </div>
                        {selectedStyles[style.id] !== undefined && (
                          <div className="ml-6 space-y-1">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{language === "vi" ? "Cường độ" : "Intensity"}</span>
                              <span>{selectedStyles[style.id]}%</span>
                            </div>
                            <Slider
                              value={[selectedStyles[style.id]]}
                              onValueChange={(value) => updateIntensity(style.id, value)}
                              min={10}
                              max={100}
                              step={10}
                              disabled={isProcessing}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2">
                  <Button
                    onClick={handleMix}
                    disabled={isProcessing || Object.keys(selectedStyles).length === 0}
                    className="w-full"
                    size="lg"
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    {isProcessing
                      ? language === "vi"
                        ? "Đang trộn..."
                        : "Mixing..."
                      : language === "vi"
                      ? "Trộn phong cách"
                      : "Mix Styles"}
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
                  {language === "vi" ? "Đang trộn phong cách..." : "Mixing styles..."}
                </p>
                <Progress value={progress} className="mb-2" />
                <p className="text-xs text-muted-foreground">
                  {Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}
                </p>
              </div>
            </div>
          ) : originalImage && mixedImage ? (
            <ResultImageViewer
              originalImage={originalImage}
              resultImage={mixedImage}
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
                    ? "Chọn ảnh và trộn phong cách nghệ thuật"
                    : "Select an image and mix art styles"}
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
