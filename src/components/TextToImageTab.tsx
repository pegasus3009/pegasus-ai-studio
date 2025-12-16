import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Wand2, Sparkles, Download, Upload, X, Lock, RefreshCw, Cpu } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ResultImageViewer } from "@/components/ResultImageViewer";
import { Progress } from "@/components/ui/progress";
import { useLanguage } from "@/contexts/LanguageContext";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAdminCheck } from "@/hooks/useAdminCheck";

interface TextToImageTabProps {
  credits: {
    total_credits: number;
    used_credits: number;
    available_credits: number;
  };
  initialPrompt?: string;
}

const PRESET_PROMPTS = {
  vi: [
    "Phong cảnh thiên nhiên tuyệt đẹp với núi non hùng vĩ và hồ nước trong xanh",
    "Chân dung nghệ thuật phong cách anime với màu sắc rực rỡ",
    "Thành phố tương lai với ánh đèn neon và công nghệ cao",
    "Tranh sơn dầu cổ điển về hoàng hôn trên biển",
    "Khu rừng thần thoại với ánh sáng kỳ ảo và sinh vật huyền bí",
  ],
  en: [
    "Beautiful natural landscape with majestic mountains and crystal clear lake",
    "Artistic portrait in anime style with vibrant colors",
    "Futuristic city with neon lights and high technology",
    "Classic oil painting of sunset over the ocean",
    "Mythical forest with magical lights and mystical creatures",
  ],
};

const STYLE_PRESETS = [
  { id: "realistic", label: "Realistic", color: "bg-blue-500" },
  { id: "anime", label: "Anime", color: "bg-pink-500" },
  { id: "artistic", label: "Artistic", color: "bg-purple-500" },
  { id: "oil-painting", label: "Oil Painting", color: "bg-amber-500" },
  { id: "watercolor", label: "Watercolor", color: "bg-cyan-500" },
  { id: "sketch", label: "Sketch", color: "bg-gray-500" },
  { id: "cartoon", label: "Cartoon", color: "bg-green-500" },
  { id: "cyberpunk", label: "Cyberpunk", color: "bg-indigo-500" },
];

const ASPECT_RATIOS = [
  { id: "1:1", label: "1:1 (Square)", width: 1024, height: 1024 },
  { id: "16:9", label: "16:9 (Landscape)", width: 1024, height: 576 },
  { id: "9:16", label: "9:16 (Portrait)", width: 576, height: 1024 },
  { id: "4:3", label: "4:3 (Classic)", width: 1024, height: 768 },
];

export function TextToImageTab({ credits, initialPrompt }: TextToImageTabProps) {
  const { t, language } = useLanguage();
  const { isAdmin } = useAdminCheck();
  const [prompt, setPrompt] = useState(initialPrompt || "");
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [selectedRatio, setSelectedRatio] = useState(ASPECT_RATIOS[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const availableCredits = credits.available_credits;

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập mô tả ảnh" : "Please enter image description");
      return;
    }

    if (availableCredits < 1) {
      toast.error(language === "vi" ? "Không đủ credits để tạo ảnh" : "Not enough credits to generate image");
      return;
    }

    setIsGenerating(true);
    setProgress(0);

    // Simulate progress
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
      // Build the enhanced prompt with style
      let enhancedPrompt = prompt;
      if (selectedStyle) {
        const styleDescriptions: Record<string, string> = {
          realistic: "ultra realistic, highly detailed, photorealistic",
          anime: "anime art style, vibrant colors, clean lines, expressive",
          artistic: "artistic masterpiece, creative composition, unique style",
          "oil-painting": "oil painting style, rich textures, classical art",
          watercolor: "watercolor painting, soft colors, flowing brush strokes",
          sketch: "pencil sketch, detailed shading, artistic drawing",
          cartoon: "cartoon style, bold colors, playful design",
          cyberpunk: "cyberpunk aesthetic, neon lights, futuristic, urban",
        };
        enhancedPrompt = `${prompt}, ${styleDescriptions[selectedStyle]}`;
      }

      const { data, error } = await supabase.functions.invoke("generate-style-preview", {
        body: {
          prompt: enhancedPrompt,
          width: selectedRatio.width,
          height: selectedRatio.height,
          // Pass reference image for face preservation if uploaded
          referenceImageUrl: referenceImage || undefined,
          characterLockEnabled: !!referenceImage,
        },
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.imageUrl) {
        setGeneratedImage(data.imageUrl);
        setModelUsed(data.modelUsed || null);
        toast.success(language === "vi" ? "Tạo ảnh thành công!" : "Image generated successfully!");
      } else {
        throw new Error("No image URL received");
      }
    } catch (error: any) {
      console.error("Error generating image:", error);
      clearInterval(progressInterval);
      
      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded, please try again later");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required, please add credits");
      } else {
        toast.error(language === "vi" ? "Không thể tạo ảnh" : "Failed to generate image");
      }
    } finally {
      setIsGenerating(false);
      setProgress(0);
    }
  };

  const handleDownload = () => {
    if (!generatedImage) return;

    const link = document.createElement("a");
    link.href = generatedImage;
    link.download = `generated-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(language === "vi" ? "Đã tải xuống ảnh" : "Image downloaded");
  };

  const handlePresetClick = (presetPrompt: string) => {
    setPrompt(presetPrompt);
  };

  const handleReset = () => {
    setGeneratedImage(null);
    setPrompt("");
    setSelectedStyle(null);
    setSelectedRatio(ASPECT_RATIOS[0]);
    setReferenceImage(null);
    setModelUsed(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error(language === "vi" ? "Vui lòng chọn file ảnh" : "Please select an image file");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setReferenceImage(event.target?.result as string);
      toast.success(language === "vi" ? "Đã tải ảnh tham chiếu" : "Reference image uploaded");
    };
    reader.readAsDataURL(file);
  };

  const removeReferenceImage = () => {
    setReferenceImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Left Panel - Input Controls */}
      <div className="space-y-6">
        <Card className="p-6">
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label htmlFor="prompt" className="text-base font-semibold">
                  {language === "vi" ? "Mô tả ảnh" : "Image Description"}
                </Label>
                <Badge variant="outline" className="text-xs">
                  {availableCredits} credits
                </Badge>
              </div>
              <Textarea
                id="prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={
                  language === "vi"
                    ? "Mô tả chi tiết ảnh bạn muốn tạo..."
                    : "Describe the image you want to generate..."
                }
                className="min-h-[120px] resize-none"
                disabled={isGenerating}
              />
            </div>

            {/* Preset Prompts */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Mẫu gợi ý" : "Preset Prompts"}
              </Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_PROMPTS[language].map((preset, idx) => (
                  <Button
                    key={idx}
                    variant="outline"
                    size="sm"
                    onClick={() => handlePresetClick(preset)}
                    disabled={isGenerating}
                    className="text-xs h-auto py-2 px-3"
                  >
                    {preset}
                  </Button>
                ))}
              </div>
            </div>

            {/* Style Selection */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Phong cách" : "Style"}
              </Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {STYLE_PRESETS.map((style) => (
                  <Button
                    key={style.id}
                    variant={selectedStyle === style.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedStyle(style.id === selectedStyle ? null : style.id)}
                    disabled={isGenerating}
                    className="h-auto py-2"
                  >
                    <div className={`w-3 h-3 rounded-full ${style.color} mr-2`} />
                    <span className="text-xs">{style.label}</span>
                  </Button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Tỷ lệ khung hình" : "Aspect Ratio"}
              </Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ASPECT_RATIOS.map((ratio) => (
                  <Button
                    key={ratio.id}
                    variant={selectedRatio.id === ratio.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedRatio(ratio)}
                    disabled={isGenerating}
                    className="text-xs"
                  >
                    {ratio.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Reference Image Upload */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Ảnh tham chiếu khuôn mặt" : "Face Reference Image"}
              </Label>
              {referenceImage ? (
                <div className="space-y-2">
                  <div className="relative w-full h-32 rounded-lg overflow-hidden border border-border">
                    <img
                      src={referenceImage}
                      alt="Reference"
                      className="w-full h-full object-cover"
                    />
                    <Button
                      variant="destructive"
                      size="sm"
                      className="absolute top-2 right-2 h-7 w-7 p-0"
                      onClick={removeReferenceImage}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  {/* Face Lock Indicator */}
                  <Alert className="bg-primary/10 border-primary/30">
                    <Lock className="h-4 w-4 text-primary" />
                    <AlertDescription className="text-sm text-primary font-medium">
                      {language === "vi" 
                        ? "🔒 Chế độ giữ khuôn mặt đang BẬT - Ảnh sẽ giữ nguyên khuôn mặt từ ảnh tham chiếu" 
                        : "🔒 Face Lock Mode ON - Generated image will preserve face from reference"}
                    </AlertDescription>
                  </Alert>
                </div>
              ) : (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="reference-upload"
                  />
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isGenerating}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {language === "vi" ? "Tải ảnh khuôn mặt để giữ nguyên trong ảnh tạo" : "Upload face to preserve in generated image"}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1">
                    {language === "vi" 
                      ? "Tải lên ảnh chân dung rõ mặt để AI giữ nguyên khuôn mặt trong ảnh tạo"
                      : "Upload a clear portrait so AI preserves the face in generated images"}
                  </p>
                </div>
              )}
            </div>

            {/* Generate Button */}
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim() || availableCredits < 1}
              className="w-full"
              size="lg"
            >
              <Wand2 className="w-4 h-4 mr-2" />
              {isGenerating
                ? language === "vi"
                  ? "Đang tạo ảnh..."
                  : "Generating..."
                : language === "vi"
                ? "Tạo ảnh"
                : "Generate Image"}
            </Button>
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
            {generatedImage && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleGenerate} disabled={isGenerating}>
                  <RefreshCw className="w-4 h-4 mr-1" />
                  {language === "vi" ? "Tạo lại" : "Regenerate"}
                </Button>
                <Button variant="outline" size="sm" onClick={handleReset}>
                  {language === "vi" ? "Tạo mới" : "New"}
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownload}>
                  <Download className="w-4 h-4 mr-1" />
                  {language === "vi" ? "Tải xuống" : "Download"}
                </Button>
              </div>
            )}
          </div>

          {isGenerating ? (
            <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
              <div className="text-center px-8 w-full max-w-xs">
                <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                <p className="text-sm font-medium text-foreground mb-2">
                  {language === "vi" ? "Đang tạo ảnh..." : "Generating image..."}
                </p>
                <Progress value={progress} className="mb-2" />
                <p className="text-xs text-muted-foreground">{Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}</p>
              </div>
            </div>
          ) : generatedImage ? (
            <div className="space-y-2">
              <div className="aspect-square rounded-lg overflow-hidden border border-border">
                <img src={generatedImage} alt="Generated" className="w-full h-full object-contain" />
              </div>
              {/* Admin-only: Model info display */}
              {isAdmin && modelUsed && (
                <div className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg text-xs text-muted-foreground">
                  <Cpu className="w-3 h-3" />
                  <span className="font-medium">Model:</span>
                  <Badge variant="secondary" className="text-xs font-mono">
                    {modelUsed}
                  </Badge>
                </div>
              )}
            </div>
          ) : (
            <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
              <div className="text-center text-muted-foreground">
                <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">
                  {language === "vi"
                    ? "Nhập mô tả và nhấn 'Tạo ảnh'"
                    : "Enter description and click 'Generate Image'"}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
