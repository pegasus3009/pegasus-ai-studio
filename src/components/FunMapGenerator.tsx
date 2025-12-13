import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { MapPin, Wand2, Sparkles, Download, RotateCcw, Loader2, Upload, X, Edit3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import { useLanguage } from "@/contexts/LanguageContext";

interface FunMapGeneratorProps {
  credits: {
    total_credits: number;
    used_credits: number;
    available_credits: number;
  };
}

const MAP_STYLES = [
  { 
    id: "diorama", 
    labelVi: "Sa bàn tiểu cảnh (Diorama)", 
    labelEn: "Diorama Miniature",
    prompt: "diorama miniature model, tilt-shift photography, tiny detailed world"
  },
  { 
    id: "isometric", 
    labelVi: "3D đẳng cự (Isometric)", 
    labelEn: "3D Isometric",
    prompt: "3D isometric map, low poly art style, clean geometric shapes"
  },
  { 
    id: "illustrated", 
    labelVi: "Bản đồ minh họa", 
    labelEn: "Illustrated Map",
    prompt: "illustrated map, hand-drawn style, colorful artistic map"
  },
  { 
    id: "realistic", 
    labelVi: "Mô hình thực tế", 
    labelEn: "Realistic Model",
    prompt: "realistic 3D architectural model, detailed miniature, photorealistic render"
  },
  { 
    id: "fantasy", 
    labelVi: "Bản đồ Fantasy", 
    labelEn: "Fantasy Map",
    prompt: "fantasy map style, magical world, RPG game map aesthetic"
  },
  { 
    id: "vintage", 
    labelVi: "Bản đồ cổ điển", 
    labelEn: "Vintage Map",
    prompt: "vintage antique map style, sepia tones, old cartography style"
  },
];

const ASPECT_RATIOS = [
  { id: "square", label: "1:1 (Vuông)", width: 1024, height: 1024 },
  { id: "landscape", label: "16:9 (Ngang)", width: 1024, height: 576 },
  { id: "portrait", label: "3:4 (Dọc)", width: 768, height: 1024 },
];

const QUALITY_OPTIONS = [
  { id: "standard", label: "HD" },
  { id: "high", label: "4K Ultra HD" },
];

const THEME_PRESETS = {
  vi: [
    { label: "Công nghiệp hiện đại", value: "Công nghiệp hiện đại với nhà máy và khu công nghiệp" },
    { label: "Di tích lịch sử", value: "Di tích lịch sử với đền chùa cổ kính và kiến trúc truyền thống" },
    { label: "Nông thôn Việt Nam", value: "Làng quê Việt Nam với ruộng lúa, đồng hoa và nhà tranh" },
    { label: "Đô thị sầm uất", value: "Thành phố đô thị sầm uất với cao ốc và đường phố tấp nập" },
    { label: "Biển đảo nhiệt đới", value: "Biển đảo nhiệt đới với bãi cát trắng và nước biển xanh" },
    { label: "Vùng núi cao", value: "Vùng núi cao với sương mù, ruộng bậc thang và làng bản" },
  ],
  en: [
    { label: "Modern Industrial", value: "Modern industrial with factories and industrial zones" },
    { label: "Historical Sites", value: "Historical sites with ancient temples and traditional architecture" },
    { label: "Rural Countryside", value: "Rural countryside with rice fields, flower gardens and cottages" },
    { label: "Urban City", value: "Bustling urban city with skyscrapers and busy streets" },
    { label: "Tropical Island", value: "Tropical island with white sandy beaches and blue ocean" },
    { label: "Mountain Region", value: "Highland region with misty mountains, terraced fields and villages" },
  ],
};

export function FunMapGenerator({ credits }: FunMapGeneratorProps) {
  const { language } = useLanguage();
  const [location, setLocation] = useState("");
  const [theme, setTheme] = useState("");
  const [selectedStyle, setSelectedStyle] = useState(MAP_STYLES[0].id);
  const [aspectRatio, setAspectRatio] = useState(ASPECT_RATIOS[0]);
  const [quality, setQuality] = useState(QUALITY_OPTIONS[0].id);
  const [extraNotes, setExtraNotes] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [analysisData, setAnalysisData] = useState<{
    landscape?: string;
    landmarks?: string[];
    vibe?: string;
    characters?: string;
  } | null>(null);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [showEditPrompt, setShowEditPrompt] = useState(false);
  const [editPrompt, setEditPrompt] = useState("");
  const [lastPrompt, setLastPrompt] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const availableCredits = credits.available_credits;
  const themePresets = THEME_PRESETS[language as keyof typeof THEME_PRESETS] || THEME_PRESETS.en;

  const handleAnalyzeLocation = async () => {
    if (!location.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập địa điểm" : "Please enter a location");
      return;
    }

    setIsAnalyzing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const { data, error } = await supabase.functions.invoke("generate-fun-map", {
        body: {
          action: "analyze",
          location,
          theme: theme || undefined,
          language,
        },
      });

      if (error) throw error;

      if (data?.analysis) {
        setAnalysisData(data.analysis);
        toast.success(language === "vi" ? "Đã phân tích địa điểm!" : "Location analyzed!");
      }
    } catch (error: any) {
      console.error("Analysis error:", error);
      toast.error(language === "vi" ? "Không thể phân tích địa điểm" : "Failed to analyze location");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerate = async () => {
    if (!location.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập địa điểm" : "Please enter a location");
      return;
    }

    if (availableCredits < 2) {
      toast.error(language === "vi" ? "Cần ít nhất 2 credits để tạo bản đồ" : "Need at least 2 credits to generate map");
      return;
    }

    setIsGenerating(true);
    setProgress(0);

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + 10;
      });
    }, 800);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const styleConfig = MAP_STYLES.find(s => s.id === selectedStyle);

      const { data, error } = await supabase.functions.invoke("generate-fun-map", {
        body: {
          action: "generate",
          location,
          theme: theme || undefined,
          style: styleConfig?.prompt || "diorama miniature model",
          styleName: language === "vi" ? styleConfig?.labelVi : styleConfig?.labelEn,
          quality: quality === "high" ? "8k Ultra HD" : "HD",
          extraNotes,
          width: aspectRatio.width,
          height: aspectRatio.height,
          language,
          analysisData,
          referenceImage,
        },
      });

      // Store the prompt for potential edits
      const stylePrompt = `${location} - ${styleConfig?.labelVi || styleConfig?.labelEn} - ${theme || "Default"}`;
      setLastPrompt(stylePrompt);

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.imageUrl) {
        setGeneratedImage(data.imageUrl);
        toast.success(language === "vi" ? "Tạo bản đồ thành công!" : "Map generated successfully!");
      } else {
        throw new Error("No image URL received");
      }
    } catch (error: any) {
      console.error("Error generating map:", error);
      clearInterval(progressInterval);
      
      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded, please try again later");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required, please add credits");
      } else {
        toast.error(language === "vi" ? "Không thể tạo bản đồ" : "Failed to generate map");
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
    link.download = `fun-map-${location.replace(/\s+/g, '-')}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(language === "vi" ? "Đã tải xuống" : "Downloaded");
  };

  const handleReset = () => {
    setGeneratedImage(null);
    setAnalysisData(null);
    setProgress(0);
    setShowEditPrompt(false);
    setEditPrompt("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error(language === "vi" ? "Vui lòng chọn file ảnh" : "Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error(language === "vi" ? "Ảnh không được quá 5MB" : "Image must be under 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setReferenceImage(base64);
      toast.success(language === "vi" ? "Đã tải ảnh tham khảo" : "Reference image uploaded");
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveReferenceImage = () => {
    setReferenceImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRegenerate = async () => {
    if (!editPrompt.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập yêu cầu chỉnh sửa" : "Please enter edit request");
      return;
    }

    if (availableCredits < 2) {
      toast.error(language === "vi" ? "Cần ít nhất 2 credits" : "Need at least 2 credits");
      return;
    }

    setIsGenerating(true);
    setProgress(0);
    setShowEditPrompt(false);

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + 10;
      });
    }, 800);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const styleConfig = MAP_STYLES.find(s => s.id === selectedStyle);

      const { data, error } = await supabase.functions.invoke("generate-fun-map", {
        body: {
          action: "generate",
          location,
          theme: theme || undefined,
          style: styleConfig?.prompt || "diorama miniature model",
          styleName: language === "vi" ? styleConfig?.labelVi : styleConfig?.labelEn,
          quality: quality === "high" ? "8k Ultra HD" : "HD",
          extraNotes: `${extraNotes} ${editPrompt}`,
          width: aspectRatio.width,
          height: aspectRatio.height,
          language,
          analysisData,
          referenceImage: generatedImage, // Use current image as reference
          editMode: true,
          editPrompt,
        },
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.imageUrl) {
        setGeneratedImage(data.imageUrl);
        setEditPrompt("");
        toast.success(language === "vi" ? "Đã tạo lại bản đồ!" : "Map regenerated!");
      } else {
        throw new Error("No image URL received");
      }
    } catch (error: any) {
      console.error("Error regenerating map:", error);
      clearInterval(progressInterval);
      toast.error(language === "vi" ? "Không thể tạo lại bản đồ" : "Failed to regenerate map");
    } finally {
      setIsGenerating(false);
      setProgress(0);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Left Panel - Input Controls */}
      <div className="space-y-6">
        <Card className="p-6">
          <div className="space-y-5">
            {/* Location Input */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label htmlFor="location" className="text-base font-semibold flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {language === "vi" ? "Địa điểm" : "Location"}
                </Label>
                <Badge variant="outline" className="text-xs">
                  {availableCredits} credits
                </Badge>
              </div>
              <div className="flex gap-2">
                <Input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={language === "vi" 
                    ? "VD: Phường Vĩnh Tân, Bình Dương" 
                    : "E.g: Tokyo, Japan"
                  }
                  disabled={isGenerating}
                  className="flex-1"
                />
                <Button 
                  variant="outline" 
                  onClick={handleAnalyzeLocation}
                  disabled={isAnalyzing || isGenerating || !location.trim()}
                >
                  {isAnalyzing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wand2 className="w-4 h-4" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {language === "vi" 
                  ? "Nhập tên địa điểm, AI sẽ tự động tìm các địa danh nổi tiếng" 
                  : "Enter location name, AI will find famous landmarks automatically"
                }
              </p>
            </div>

            {/* Theme Selection */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Chủ đề / Theme" : "Theme"}
              </Label>
              <Textarea
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                placeholder={language === "vi" 
                  ? "VD: Công nghiệp hiện đại kết hợp Di tích lịch sử" 
                  : "E.g: Modern industry combined with historical sites"
                }
                className="min-h-[60px] resize-none"
                disabled={isGenerating}
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {themePresets.map((preset, idx) => (
                  <Button
                    key={idx}
                    variant="outline"
                    size="sm"
                    onClick={() => setTheme(preset.value)}
                    disabled={isGenerating}
                    className="text-xs h-auto py-1.5 px-2"
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Map Style */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Phong cách bản đồ" : "Map Style"}
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {MAP_STYLES.map((style) => (
                  <Button
                    key={style.id}
                    variant={selectedStyle === style.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedStyle(style.id)}
                    disabled={isGenerating}
                    className="h-auto py-2 text-xs justify-start"
                  >
                    {language === "vi" ? style.labelVi : style.labelEn}
                  </Button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Tỷ lệ khung hình" : "Aspect Ratio"}
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {ASPECT_RATIOS.map((ratio) => (
                  <Button
                    key={ratio.id}
                    variant={aspectRatio.id === ratio.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAspectRatio(ratio)}
                    disabled={isGenerating}
                    className="text-xs"
                  >
                    {ratio.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Quality */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Chất lượng" : "Quality"}
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {QUALITY_OPTIONS.map((option) => (
                  <Button
                    key={option.id}
                    variant={quality === option.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setQuality(option.id)}
                    disabled={isGenerating}
                    className="text-xs"
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Reference Image Upload */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Ảnh tham khảo (Tùy chọn)" : "Reference Image (Optional)"}
              </Label>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                ref={fileInputRef}
                className="hidden"
                disabled={isGenerating}
              />
              {referenceImage ? (
                <div className="relative">
                  <img 
                    src={referenceImage} 
                    alt="Reference" 
                    className="w-full h-32 object-cover rounded-lg border border-border"
                  />
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute top-2 right-2 h-6 w-6"
                    onClick={handleRemoveReferenceImage}
                    disabled={isGenerating}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="w-full h-20 border-dashed"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isGenerating}
                >
                  <div className="flex flex-col items-center gap-1">
                    <Upload className="w-5 h-5" />
                    <span className="text-xs">
                      {language === "vi" ? "Tải ảnh bản đồ 2D hoặc vẽ tay" : "Upload 2D map or sketch"}
                    </span>
                  </div>
                </Button>
              )}
              <p className="text-xs text-muted-foreground mt-1">
                {language === "vi" 
                  ? "Ảnh sẽ giúp AI hiểu rõ hơn về khu vực" 
                  : "Image helps AI understand the area better"
                }
              </p>
            </div>

            {/* Extra Notes */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Ghi chú thêm (Tùy chọn)" : "Extra Notes (Optional)"}
              </Label>
              <Textarea
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder={language === "vi" 
                  ? "VD: Có xe container chạy trên đường, cờ đỏ sao vàng ở các di tích..." 
                  : "E.g: Add delivery trucks on roads, colorful flags at landmarks..."
                }
                className="min-h-[60px] resize-none"
                disabled={isGenerating}
              />
            </div>

            {/* Analysis Results */}
            {analysisData && (
              <Card className="p-4 bg-muted/50 space-y-2">
                <Label className="text-sm font-semibold">
                  {language === "vi" ? "Kết quả phân tích:" : "Analysis Results:"}
                </Label>
                {analysisData.landscape && (
                  <p className="text-xs text-muted-foreground">
                    <strong>{language === "vi" ? "Địa hình: " : "Terrain: "}</strong>
                    {analysisData.landscape}
                  </p>
                )}
                {analysisData.landmarks && analysisData.landmarks.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    <strong>{language === "vi" ? "Địa danh: " : "Landmarks: "}</strong>
                    <ul className="list-disc list-inside mt-1">
                      {analysisData.landmarks.map((lm, idx) => (
                        <li key={idx}>{lm}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {analysisData.vibe && (
                  <p className="text-xs text-muted-foreground">
                    <strong>{language === "vi" ? "Không khí: " : "Vibe: "}</strong>
                    {analysisData.vibe}
                  </p>
                )}
              </Card>
            )}

            {/* Generate Button */}
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || !location.trim() || availableCredits < 2}
              className="w-full"
              size="lg"
            >
              <Wand2 className="w-4 h-4 mr-2" />
              {isGenerating
                ? language === "vi"
                  ? "Đang tạo bản đồ..."
                  : "Generating..."
                : language === "vi"
                ? "Tạo bản đồ (2 credits)"
                : "Generate Map (2 credits)"}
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
                <Button variant="outline" size="sm" onClick={handleReset}>
                  <RotateCcw className="w-4 h-4 mr-1" />
                  {language === "vi" ? "Tạo mới" : "New"}
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setShowEditPrompt(!showEditPrompt)}
                >
                  <Edit3 className="w-4 h-4 mr-1" />
                  {language === "vi" ? "Chỉnh sửa" : "Edit"}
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
                  {language === "vi" ? "Đang tạo bản đồ thú vị..." : "Creating fun map..."}
                </p>
                <Progress value={progress} className="mb-2" />
                <p className="text-xs text-muted-foreground">
                  {Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}
                </p>
              </div>
            </div>
          ) : generatedImage ? (
            <div className="space-y-4">
              <div className="rounded-lg overflow-hidden border border-border">
                <img src={generatedImage} alt="Generated Map" className="w-full h-auto object-contain" />
              </div>
              
              {/* Edit Prompt Section */}
              {showEditPrompt && (
                <Card className="p-4 bg-muted/50 space-y-3">
                  <Label className="text-sm font-medium">
                    {language === "vi" ? "Chỉnh sửa bản đồ" : "Edit Map"}
                  </Label>
                  <Textarea
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    placeholder={language === "vi" 
                      ? "VD: Thêm nhiều cây xanh hơn, đổi màu mái nhà thành đỏ, thêm sông ở giữa..." 
                      : "E.g: Add more trees, change roof color to red, add river in the middle..."
                    }
                    className="min-h-[80px] resize-none"
                    disabled={isGenerating}
                  />
                  <div className="flex gap-2">
                    <Button
                      onClick={handleRegenerate}
                      disabled={isGenerating || !editPrompt.trim() || availableCredits < 2}
                      size="sm"
                      className="flex-1"
                    >
                      <Wand2 className="w-4 h-4 mr-1" />
                      {language === "vi" ? "Tạo lại (2 credits)" : "Regenerate (2 credits)"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setShowEditPrompt(false);
                        setEditPrompt("");
                      }}
                    >
                      {language === "vi" ? "Hủy" : "Cancel"}
                    </Button>
                  </div>
                </Card>
              )}
            </div>
          ) : (
            <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
              <div className="text-center text-muted-foreground p-6">
                <MapPin className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <p className="text-sm font-medium mb-2">
                  {language === "vi"
                    ? "Tạo bản đồ 3D thú vị"
                    : "Create Fun 3D Map"}
                </p>
                <p className="text-xs">
                  {language === "vi"
                    ? "Nhập địa điểm và chọn phong cách để bắt đầu"
                    : "Enter location and choose style to start"}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
