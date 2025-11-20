import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Upload, Sparkles, Copy, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Progress } from "@/components/ui/progress";
import { compressImage } from "@/lib/imageUtils";

export function ImageToPrompt() {
  const { language } = useLanguage();
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [generatedPrompt, setGeneratedPrompt] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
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
        setUploadedImage(compressed);
        setGeneratedPrompt("");
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Error processing image:", error);
      toast.error(language === "vi" ? "Không thể tải ảnh" : "Failed to load image");
    }
  };

  const handleAnalyze = async () => {
    if (!uploadedImage) {
      toast.error(language === "vi" ? "Vui lòng chọn ảnh" : "Please select an image");
      return;
    }

    setIsAnalyzing(true);
    setProgress(0);

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 85) {
          clearInterval(progressInterval);
          return 85;
        }
        return prev + 5;
      });
    }, 600);

    try {
      const { data, error } = await supabase.functions.invoke("analyze-image-prompt", {
        body: {
          imageUrl: uploadedImage,
          language,
        },
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.prompt) {
        setGeneratedPrompt(data.prompt);
        toast.success(
          language === "vi" ? "Đã tạo prompt!" : "Prompt generated!"
        );
      } else {
        throw new Error("No prompt received");
      }
    } catch (error: any) {
      console.error("Error analyzing image:", error);
      clearInterval(progressInterval);

      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể phân tích" : "Failed to analyze");
      }
    } finally {
      setIsAnalyzing(false);
      setProgress(0);
    }
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(generatedPrompt);
    toast.success(language === "vi" ? "Đã sao chép" : "Copied");
  };

  const handleReset = () => {
    setUploadedImage(null);
    setGeneratedPrompt("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left Panel - Upload & Image */}
        <Card className="p-6">
          <div className="space-y-4">
            <Label className="text-base font-semibold">
              {language === "vi" ? "Tải ảnh lên" : "Upload Image"}
            </Label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
              id="image-to-prompt-upload"
            />
            <label
              htmlFor="image-to-prompt-upload"
              className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
            >
              <Upload className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                {language === "vi" ? "Click để chọn ảnh" : "Click to select image"}
              </p>
            </label>

            {uploadedImage && (
              <div className="relative">
                <img
                  src={uploadedImage}
                  alt="Uploaded"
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

            {uploadedImage && (
              <Button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="w-full"
                size="lg"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                {isAnalyzing
                  ? language === "vi"
                    ? "Đang phân tích..."
                    : "Analyzing..."
                  : language === "vi"
                  ? "Tạo Prompt"
                  : "Generate Prompt"}
              </Button>
            )}
          </div>
        </Card>

        {/* Right Panel - Generated Prompt */}
        <Card className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">
                {language === "vi" ? "Prompt được tạo" : "Generated Prompt"}
              </Label>
              {generatedPrompt && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyPrompt}
                >
                  <Copy className="w-4 h-4 mr-1" />
                  {language === "vi" ? "Sao chép" : "Copy"}
                </Button>
              )}
            </div>

            {isAnalyzing ? (
              <div className="min-h-[300px] bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                <div className="text-center px-8 w-full max-w-xs">
                  <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                  <p className="text-sm font-medium text-foreground mb-2">
                    {language === "vi" ? "Đang phân tích ảnh..." : "Analyzing image..."}
                  </p>
                  <Progress value={progress} className="mb-2" />
                  <p className="text-xs text-muted-foreground">
                    {Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}
                  </p>
                </div>
              </div>
            ) : generatedPrompt ? (
              <Textarea
                value={generatedPrompt}
                onChange={(e) => setGeneratedPrompt(e.target.value)}
                className="min-h-[300px] font-mono text-sm"
                placeholder={language === "vi" ? "Prompt sẽ xuất hiện ở đây..." : "Prompt will appear here..."}
              />
            ) : (
              <div className="min-h-[300px] bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                <div className="text-center text-muted-foreground">
                  <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="text-sm">
                    {language === "vi"
                      ? "Tải ảnh lên và tạo prompt mô tả"
                      : "Upload an image to generate a descriptive prompt"}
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
