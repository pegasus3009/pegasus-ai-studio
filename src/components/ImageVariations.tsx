import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Upload, Download, X, Sparkles, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Progress } from "@/components/ui/progress";
import { compressImage } from "@/lib/imageUtils";

const SIMILARITY_LEVELS = {
  low: { vi: "Thấp - Khác biệt lớn", en: "Low - Very Different" },
  medium: { vi: "Trung bình - Cân bằng", en: "Medium - Balanced" },
  high: { vi: "Cao - Rất giống", en: "High - Very Similar" },
};

export function ImageVariations() {
  const { language } = useLanguage();
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [variations, setVariations] = useState<string[]>([]);
  const [variationCount, setVariationCount] = useState([4]);
  const [similarity, setSimilarity] = useState<"low" | "medium" | "high">("medium");
  const [styleModification, setStyleModification] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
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
        setVariations([]);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      toast.error(language === "vi" ? "Không thể tải ảnh" : "Failed to load image");
    }
  };

  const calculateBatchCredits = (count: number): number => {
    if (count <= 1) return 1;
    if (count <= 3) return count;
    if (count <= 5) return count - 1;
    if (count <= 10) return count - 2;
    return Math.ceil(count * 0.8);
  };

  const handleGenerate = async () => {
    if (!originalImage) {
      toast.error(language === "vi" ? "Vui lòng chọn ảnh" : "Please select an image");
      return;
    }

    const creditsNeeded = calculateBatchCredits(variationCount[0]);
    const discount = variationCount[0] - creditsNeeded;
    
    if (discount > 0) {
      toast.info(
        language === "vi" 
          ? `Tạo ${variationCount[0]} ảnh chỉ tốn ${creditsNeeded} credits (tiết kiệm ${discount} credits)! 🎉`
          : `Generate ${variationCount[0]} images for only ${creditsNeeded} credits (save ${discount} credits)! 🎉`
      );
    }

    setIsGenerating(true);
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
      const { data, error } = await supabase.functions.invoke("generate-variations", {
        body: {
          imageUrl: originalImage,
          count: variationCount[0],
          similarity,
          styleModification: styleModification || undefined,
        },
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.variations && Array.isArray(data.variations)) {
        setVariations(data.variations);
        const savedCredits = data.credits_saved || 0;
        if (savedCredits > 0) {
          toast.success(
            language === "vi"
              ? `Đã tạo ${data.variations.length} ảnh! Sử dụng ${data.credits_used} credits (tiết kiệm ${savedCredits} credits) 💰`
              : `Generated ${data.variations.length} images! Used ${data.credits_used} credits (saved ${savedCredits} credits) 💰`
          );
        } else {
          toast.success(
            language === "vi"
              ? `Đã tạo ${data.variations.length} biến thể!`
              : `Generated ${data.variations.length} variations!`
          );
        }
      } else {
        throw new Error("No variations received");
      }
    } catch (error: any) {
      console.error("Error generating variations:", error);
      clearInterval(progressInterval);

      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể tạo biến thể" : "Failed to generate variations");
      }
    } finally {
      setIsGenerating(false);
      setProgress(0);
    }
  };

  const handleDownloadAll = () => {
    variations.forEach((variation, index) => {
      const link = document.createElement("a");
      link.href = variation;
      link.download = `variation-${index + 1}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
    toast.success(language === "vi" ? "Đã tải xuống tất cả" : "Downloaded all");
  };

  const handleReset = () => {
    setOriginalImage(null);
    setVariations([]);
    setStyleModification("");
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
                {language === "vi" ? "Tải ảnh gốc" : "Upload Original Image"}
              </Label>
              <div className="relative">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                  id="variation-image-upload"
                />
                <label
                  htmlFor="variation-image-upload"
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
                {/* Variation Count */}
                <div>
                  <Label className="text-sm font-medium mb-2 block">
                    {language === "vi" ? "Số lượng biến thể" : "Number of Variations"}: {variationCount[0]}
                  </Label>
                  <Slider
                    value={variationCount}
                    onValueChange={setVariationCount}
                    min={2}
                    max={6}
                    step={1}
                    disabled={isGenerating}
                  />
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-xs text-muted-foreground">
                      {language === "vi" ? "2-6 biến thể" : "2-6 variations"}
                    </p>
                    {(() => {
                      const credits = calculateBatchCredits(variationCount[0]);
                      const discount = variationCount[0] - credits;
                      return discount > 0 ? (
                        <Badge variant="secondary" className="text-xs">
                          {credits} credits (-{discount} 💰)
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          {credits} credits
                        </Badge>
                      );
                    })()}
                  </div>
                </div>

                {/* Similarity Level */}
                <div>
                  <Label className="text-sm font-medium mb-2 block">
                    {language === "vi" ? "Độ tương đồng" : "Similarity Level"}
                  </Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(SIMILARITY_LEVELS) as Array<keyof typeof SIMILARITY_LEVELS>).map(
                      (level) => (
                        <Button
                          key={level}
                          variant={similarity === level ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSimilarity(level)}
                          disabled={isGenerating}
                          className="text-xs h-auto py-2"
                        >
                          {SIMILARITY_LEVELS[level][language]}
                        </Button>
                      )
                    )}
                  </div>
                </div>

                {/* Style Modification */}
                <div>
                  <Label htmlFor="style-mod" className="text-sm font-medium mb-2 block">
                    {language === "vi" ? "Thay đổi phong cách (tùy chọn)" : "Style Modification (Optional)"}
                  </Label>
                  <Input
                    id="style-mod"
                    value={styleModification}
                    onChange={(e) => setStyleModification(e.target.value)}
                    placeholder={
                      language === "vi"
                        ? "VD: Thêm hiệu ứng mùa đông"
                        : "E.g: Add winter effects"
                    }
                    disabled={isGenerating}
                  />
                </div>

                {/* Generate Button */}
                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating || !originalImage}
                  className="w-full"
                  size="lg"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {isGenerating
                    ? language === "vi"
                      ? "Đang tạo..."
                      : "Generating..."
                    : language === "vi"
                    ? "Tạo biến thể"
                    : "Generate Variations"}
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
                {language === "vi" ? "Biến thể" : "Variations"}
                {variations.length > 0 && ` (${variations.length})`}
              </Label>
              {variations.length > 0 && (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleGenerate} disabled={isGenerating}>
                    <RefreshCw className="w-4 h-4 mr-1" />
                    {language === "vi" ? "Tạo lại" : "Regenerate"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleDownloadAll}>
                    <Download className="w-4 h-4 mr-1" />
                    {language === "vi" ? "Tải tất cả" : "Download All"}
                  </Button>
                </div>
              )}
            </div>

            {isGenerating ? (
              <div className="min-h-[400px] bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                <div className="text-center px-8 w-full max-w-xs">
                  <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                  <p className="text-sm font-medium text-foreground mb-2">
                    {language === "vi" ? "Đang tạo biến thể..." : "Generating variations..."}
                  </p>
                  <Progress value={progress} className="mb-2" />
                  <p className="text-xs text-muted-foreground">
                    {Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}
                  </p>
                </div>
              </div>
            ) : variations.length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {variations.map((variation, index) => (
                  <div key={index} className="group relative">
                    <img
                      src={variation}
                      alt={`Variation ${index + 1}`}
                      className="w-full rounded-lg border border-border transition-transform group-hover:scale-[1.02]"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const link = document.createElement("a");
                        link.href = variation;
                        link.download = `variation-${index + 1}-${Date.now()}.png`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        toast.success(language === "vi" ? "Đã tải xuống" : "Downloaded");
                      }}
                      className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                    <Badge className="absolute top-2 left-2">#{index + 1}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="min-h-[400px] bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                <div className="text-center text-muted-foreground">
                  <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="text-sm">
                    {language === "vi" ? "Chọn ảnh và tạo biến thể" : "Select image and generate variations"}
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
