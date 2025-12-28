import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { MapPin, Wand2, Sparkles, Download, RotateCcw, Loader2, Upload, X, Edit3, RefreshCw, Type } from "lucide-react";
import { Switch } from "@/components/ui/switch";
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
    id: "realistic", 
    labelVi: "Thực tế", 
    labelEn: "Realistic",
    prompt: "photorealistic aerial view, satellite imagery style, realistic 3D terrain model, high detail photography"
  },
  { 
    id: "miniature", 
    labelVi: "Tiểu cảnh", 
    labelEn: "Miniature",
    prompt: "tilt-shift diorama miniature model, tiny detailed world, toy-like appearance, soft focus edges"
  },
  { 
    id: "isometric", 
    labelVi: "Isometric", 
    labelEn: "Isometric",
    prompt: "3D isometric map view, clean geometric shapes, low poly art style, flat colors, game asset style"
  },
  { 
    id: "vintage", 
    labelVi: "Cổ điển", 
    labelEn: "Classic",
    prompt: "vintage antique map style, sepia tones, old cartography, hand-drawn illustrations, aged paper texture"
  },
  { 
    id: "fantasy", 
    labelVi: "Fantasy Game", 
    labelEn: "Fantasy Game",
    prompt: "fantasy RPG game map, magical world, vibrant colors, medieval style landmarks, treasure map aesthetic"
  },
];

const ASPECT_RATIOS = [
  { id: "square", label: "1:1 (Hình vuông)", width: 1024, height: 1024 },
  { id: "landscape", label: "16:9 (Hình ngang)", width: 1024, height: 576 },
  { id: "portrait", label: "3:4 (Hình dọc)", width: 768, height: 1024 },
];

const QUALITY_OPTIONS = [
  { id: "standard", label: "HD" },
  { id: "high", label: "4K Ultra HD" },
];

const LABEL_DETAIL_OPTIONS = [
  { id: "all", labelVi: "Tất cả địa danh", labelEn: "All locations" },
  { id: "important", labelVi: "Chỉ quan trọng", labelEn: "Important only" },
  { id: "none", labelVi: "Không hiển thị", labelEn: "No labels" },
];

const THEME_PRESETS = {
  vi: [
    { label: "Kiến trúc & Giao thông", value: "Kiến trúc đặc trưng và hệ thống giao thông" },
    { label: "Địa điểm nổi tiếng", value: "Các địa điểm du lịch và công trình nổi tiếng" },
    { label: "Ẩm thực địa phương", value: "Văn hóa ẩm thực và các món ăn đặc sản địa phương" },
    { label: "Địa hình tự nhiên", value: "Địa hình tự nhiên với núi đồi, sông ngòi và cảnh quan" },
    { label: "Lịch sử & Di tích", value: "Di tích lịch sử và các công trình cổ" },
    { label: "Công nghiệp", value: "Khu công nghiệp, nhà máy và hoạt động sản xuất" },
  ],
  en: [
    { label: "Architecture & Transport", value: "Characteristic architecture and transportation systems" },
    { label: "Famous Places", value: "Tourist attractions and famous landmarks" },
    { label: "Cuisine", value: "Food culture and local specialty dishes" },
    { label: "Natural Terrain", value: "Natural terrain with mountains, rivers and landscapes" },
    { label: "History & Heritage", value: "Historical sites and ancient monuments" },
    { label: "Industry", value: "Industrial zones, factories and manufacturing activities" },
  ],
};

export function FunMapGenerator({ credits }: FunMapGeneratorProps) {
  const { language } = useLanguage();
  const [location, setLocation] = useState("");
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);
  const [selectedStyles, setSelectedStyles] = useState<string[]>([MAP_STYLES[0].id]);
  const [aspectRatio, setAspectRatio] = useState(ASPECT_RATIOS[0]);
  const [quality, setQuality] = useState(QUALITY_OPTIONS[0].id);
  const [extraNotes, setExtraNotes] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isBuildingPrompt, setIsBuildingPrompt] = useState(false);
  const [progress, setProgress] = useState(0);
  const [generatedImages, setGeneratedImages] = useState<{styleId: string; styleName: string; imageUrl: string}[]>([]);
  const [currentGeneratingIndex, setCurrentGeneratingIndex] = useState(0);
  
  // New state for prompt building flow
  const [promptData, setPromptData] = useState<{
    location_info?: string;
    neighboring_areas?: string[];
    landmarks?: string[];
    suggested_elements?: string[];
    final_prompt?: string;
  } | null>(null);
  const [editablePrompt, setEditablePrompt] = useState("");
  const [showPromptEditor, setShowPromptEditor] = useState(false);
  
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [showEditPrompt, setShowEditPrompt] = useState(false);
  const [editPrompt, setEditPrompt] = useState("");
  const [labelDetail, setLabelDetail] = useState<"all" | "important" | "none">("all");
  const [needsReanalyze, setNeedsReanalyze] = useState(false);
  const [showWatermark, setShowWatermark] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Combine selected themes into a single string
  const combinedTheme = selectedThemes.length > 0 ? selectedThemes.join(" + ") : "";

  // Toggle theme selection
  const toggleTheme = (themeValue: string) => {
    setSelectedThemes(prev => 
      prev.includes(themeValue) 
        ? prev.filter(t => t !== themeValue)
        : [...prev, themeValue]
    );
    if (showPromptEditor) {
      setNeedsReanalyze(true);
    }
  };

  // Toggle style selection (multi-select)
  const toggleStyle = (styleId: string) => {
    setSelectedStyles(prev => {
      if (prev.includes(styleId)) {
        // Don't allow deselecting if it's the only one
        if (prev.length === 1) return prev;
        return prev.filter(s => s !== styleId);
      }
      return [...prev, styleId];
    });
    if (showPromptEditor) {
      setNeedsReanalyze(true);
    }
  };

  // Calculate credits needed
  const creditsNeeded = selectedStyles.length * 2;

  const availableCredits = credits.available_credits;
  const themePresets = THEME_PRESETS[language as keyof typeof THEME_PRESETS] || THEME_PRESETS.en;

  // Step 1: Build prompt - AI analyzes location and creates detailed prompt
  const handleBuildPrompt = async () => {
    if (!location.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập địa điểm" : "Please enter a location");
      return;
    }

    setIsBuildingPrompt(true);
    setPromptData(null);
    setShowPromptEditor(false);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      // Use first selected style for analysis
      const styleConfig = MAP_STYLES.find(s => s.id === selectedStyles[0]);

      const { data, error } = await supabase.functions.invoke("generate-fun-map", {
        body: {
          action: "build-prompt",
          location,
          theme: combinedTheme || undefined,
          style: styleConfig?.prompt || "diorama miniature model",
          styleName: language === "vi" ? styleConfig?.labelVi : styleConfig?.labelEn,
          quality: quality === "high" ? "8k Ultra HD" : "HD",
          language,
        },
      });

      if (error) throw error;

      if (data?.promptData) {
        setPromptData(data.promptData);
        setEditablePrompt(data.promptData.final_prompt || "");
        setShowPromptEditor(true);
        setNeedsReanalyze(false);
        toast.success(language === "vi" ? "Đã phân tích xong! Chỉnh sửa prompt bên dưới" : "Analysis complete! Edit prompt below");
      }
    } catch (error: any) {
      console.error("Build prompt error:", error);
      toast.error(language === "vi" ? "Không thể phân tích địa điểm" : "Failed to analyze location");
    } finally {
      setIsBuildingPrompt(false);
    }
  };

  // Step 2: Generate images for all selected styles
  const handleGenerate = async () => {
    if (!editablePrompt.trim() && !showPromptEditor) {
      await handleBuildPrompt();
      return;
    }

    if (!editablePrompt.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập prompt" : "Please enter a prompt");
      return;
    }

    if (availableCredits < creditsNeeded) {
      toast.error(
        language === "vi" 
          ? `Cần ${creditsNeeded} credits để tạo ${selectedStyles.length} bản đồ` 
          : `Need ${creditsNeeded} credits to generate ${selectedStyles.length} maps`
      );
      return;
    }

    setIsGenerating(true);
    setProgress(0);
    setGeneratedImages([]);
    setCurrentGeneratingIndex(0);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
      setIsGenerating(false);
      return;
    }

    const results: {styleId: string; styleName: string; imageUrl: string}[] = [];
    
    for (let i = 0; i < selectedStyles.length; i++) {
      const styleId = selectedStyles[i];
      const styleConfig = MAP_STYLES.find(s => s.id === styleId);
      if (!styleConfig) continue;

      setCurrentGeneratingIndex(i + 1);
      setProgress((i / selectedStyles.length) * 100);

      try {
        const { data, error } = await supabase.functions.invoke("generate-fun-map", {
          body: {
            action: "generate",
            location,
            theme: combinedTheme || undefined,
            style: styleConfig.prompt,
            styleName: language === "vi" ? styleConfig.labelVi : styleConfig.labelEn,
            quality: quality === "high" ? "8k Ultra HD" : "HD",
            extraNotes: editablePrompt,
            width: aspectRatio.width,
            height: aspectRatio.height,
            language,
            customPrompt: `${editablePrompt}. Style: ${styleConfig.prompt}. Image dimensions: ${aspectRatio.width}x${aspectRatio.height} pixels.`,
            referenceImage,
            labelDetail,
            showWatermark,
          },
        });

        if (error) {
          console.error(`Error generating ${styleConfig.labelVi}:`, error);
          // Check if the error contains credit-related info
          if (error.message?.includes('402') || error.message?.includes('Insufficient')) {
            toast.error(language === "vi" ? "Không đủ credits! Vui lòng nạp thêm." : "Insufficient credits! Please top up.");
            break;
          }
          toast.error(`${language === "vi" ? "Lỗi tạo" : "Error generating"} ${language === "vi" ? styleConfig.labelVi : styleConfig.labelEn}: ${error.message || ''}`);
          continue;
        }

        if (data?.error) {
          console.error(`Data error for ${styleConfig.labelVi}:`, data);
          if (data.code === 'INSUFFICIENT_CREDITS') {
            toast.error(data.message || (language === "vi" ? "Không đủ credits!" : "Insufficient credits!"));
            break;
          }
          toast.error(data.message || `${language === "vi" ? "Lỗi tạo" : "Error"} ${language === "vi" ? styleConfig.labelVi : styleConfig.labelEn}`);
          continue;
        }

        if (data?.imageUrl) {
          results.push({
            styleId,
            styleName: language === "vi" ? styleConfig.labelVi : styleConfig.labelEn,
            imageUrl: data.imageUrl
          });
          setGeneratedImages([...results]);
        }
      } catch (error: any) {
        console.error(`Error generating ${styleConfig.labelVi}:`, error);
        if (error.message?.includes("429")) {
          toast.error(language === "vi" ? "Quá tải, đợi 30 giây..." : "Rate limit, waiting 30s...");
          await new Promise(resolve => setTimeout(resolve, 30000));
          i--; // Retry this style
        } else if (error.message?.includes("402")) {
          toast.error(language === "vi" ? "Hết credits!" : "Out of credits!");
          break;
        }
      }
    }

    setProgress(100);
    setIsGenerating(false);
    
    if (results.length > 0) {
      toast.success(
        language === "vi" 
          ? `Đã tạo ${results.length}/${selectedStyles.length} bản đồ!` 
          : `Generated ${results.length}/${selectedStyles.length} maps!`
      );
    }
  };

  const handleDownload = (imageUrl: string, styleName: string) => {
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = `fun-map-${location.replace(/\s+/g, '-')}-${styleName}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(language === "vi" ? "Đã tải xuống" : "Downloaded");
  };

  const handleDownloadAll = () => {
    generatedImages.forEach((img, idx) => {
      setTimeout(() => {
        handleDownload(img.imageUrl, img.styleName);
      }, idx * 500);
    });
  };

  const handleReset = () => {
    setGeneratedImages([]);
    setPromptData(null);
    setEditablePrompt("");
    setShowPromptEditor(false);
    setProgress(0);
    setShowEditPrompt(false);
    setEditPrompt("");
    setNeedsReanalyze(false);
    setCurrentGeneratingIndex(0);
  };

  // Handler to track when re-analysis is needed
  const handleLocationChange = (value: string) => {
    setLocation(value);
    if (showPromptEditor) {
      setNeedsReanalyze(true);
    }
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

    if (generatedImages.length === 0) return;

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

      // Regenerate the first image with edit
      const firstImage = generatedImages[0];
      const styleConfig = MAP_STYLES.find(s => s.id === firstImage.styleId);

      const { data, error } = await supabase.functions.invoke("generate-fun-map", {
        body: {
          action: "generate",
          location,
          theme: combinedTheme || undefined,
          style: styleConfig?.prompt || "diorama miniature model",
          styleName: language === "vi" ? styleConfig?.labelVi : styleConfig?.labelEn,
          quality: quality === "high" ? "8k Ultra HD" : "HD",
          extraNotes: `${editablePrompt} ${editPrompt}`,
          width: aspectRatio.width,
          height: aspectRatio.height,
          language,
          customPrompt: `${editablePrompt} ${editPrompt}`,
          referenceImage: firstImage.imageUrl,
          editMode: true,
          editPrompt,
          labelDetail,
          showWatermark,
        },
      });

      clearInterval(progressInterval);
      setProgress(100);

      if (error) throw error;

      if (data?.imageUrl) {
        setGeneratedImages([{
          ...firstImage,
          imageUrl: data.imageUrl
        }, ...generatedImages.slice(1)]);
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
                  onChange={(e) => handleLocationChange(e.target.value)}
                  placeholder={language === "vi" 
                    ? "VD: Phường Vĩnh Tân, Bình Dương" 
                    : "E.g: Tokyo, Japan"
                  }
                  disabled={isGenerating || isBuildingPrompt}
                  className="flex-1"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {language === "vi" 
                  ? "Nhập tên địa điểm để AI phân tích và tạo prompt" 
                  : "Enter location name for AI to analyze and build prompt"
                }
              </p>
            </div>

            {/* Theme Selection - Multi-select */}
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Chủ đề (chọn nhiều)" : "Themes (multi-select)"}
              </Label>
              <div className="flex flex-wrap gap-2">
                {themePresets.map((preset, idx) => (
                  <Button
                    key={idx}
                    variant={selectedThemes.includes(preset.value) ? "default" : "outline"}
                    size="sm"
                    onClick={() => toggleTheme(preset.value)}
                    disabled={isGenerating}
                    className="text-xs h-auto py-1.5 px-2"
                  >
                    {selectedThemes.includes(preset.value) && "✓ "}
                    {preset.label}
                  </Button>
                ))}
              </div>
              {selectedThemes.length > 0 && (
                <p className="text-xs text-muted-foreground mt-2">
                  {language === "vi" ? "Đã chọn: " : "Selected: "}
                  {selectedThemes.length} {language === "vi" ? "chủ đề" : "themes"}
                </p>
              )}
            </div>

            {/* Map Style - Multi-select */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <Label className="text-sm font-medium">
                  {language === "vi" ? "Phong cách bản đồ (chọn nhiều)" : "Map Styles (multi-select)"}
                </Label>
                {selectedStyles.length > 1 && (
                  <Badge variant="secondary" className="text-xs">
                    {selectedStyles.length} × 2 = {creditsNeeded} credits
                  </Badge>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {MAP_STYLES.map((style) => (
                  <Button
                    key={style.id}
                    variant={selectedStyles.includes(style.id) ? "default" : "outline"}
                    size="sm"
                    onClick={() => toggleStyle(style.id)}
                    disabled={isGenerating}
                    className="h-auto py-2 text-xs justify-center"
                  >
                    {selectedStyles.includes(style.id) && "✓ "}
                    {language === "vi" ? style.labelVi : style.labelEn}
                  </Button>
                ))}
              </div>
              {selectedStyles.length > 1 && (
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "vi" 
                    ? `Sẽ tạo ${selectedStyles.length} bản đồ với các phong cách khác nhau`
                    : `Will generate ${selectedStyles.length} maps with different styles`
                  }
                </p>
              )}
            </div>

            {/* Label Detail Options */}
            <div>
              <Label className="text-sm font-medium mb-2 block flex items-center gap-2">
                <Type className="w-4 h-4" />
                {language === "vi" ? "Hiển thị địa danh" : "Location Labels"}
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {LABEL_DETAIL_OPTIONS.map((option) => (
                  <Button
                    key={option.id}
                    variant={labelDetail === option.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setLabelDetail(option.id as "all" | "important" | "none")}
                    disabled={isGenerating}
                    className="text-xs"
                  >
                    {language === "vi" ? option.labelVi : option.labelEn}
                  </Button>
                ))}
              </div>
            </div>

            {/* Watermark Toggle */}
            <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
              <div className="flex flex-col gap-0.5">
                <Label className="text-sm font-medium">
                  {language === "vi" ? "Chữ ký website" : "Website Watermark"}
                </Label>
                <span className="text-xs text-muted-foreground">
                  {language === "vi" 
                    ? "Hiển thị pegasus.io.vn ở góc phải ảnh" 
                    : "Show pegasus.io.vn at bottom right"
                  }
                </span>
              </div>
              <Switch
                checked={showWatermark}
                onCheckedChange={setShowWatermark}
                disabled={isGenerating}
              />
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

            {/* Prompt Editor Section - Shows after AI analysis */}
            {showPromptEditor && promptData && (
              <Card className="p-4 bg-primary/5 border-primary/20 space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold text-primary">
                    {language === "vi" ? "📝 Bước 2: Chỉnh sửa Prompt" : "📝 Step 2: Edit Prompt"}
                  </Label>
                  <Badge variant="secondary" className="text-xs">
                    {language === "vi" ? "AI đã phân tích xong" : "AI analyzed"}
                  </Badge>
                </div>

                {/* Location Info */}
                {promptData.location_info && (
                  <p className="text-xs text-muted-foreground">
                    <strong>{language === "vi" ? "Thông tin: " : "Info: "}</strong>
                    {promptData.location_info}
                  </p>
                )}

                {/* Neighboring Areas */}
                {promptData.neighboring_areas && promptData.neighboring_areas.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    <strong>{language === "vi" ? "🗺️ Ranh giới với: " : "🗺️ Borders with: "}</strong>
                    <span>{promptData.neighboring_areas.join(", ")}</span>
                  </div>
                )}

                {/* Landmarks */}
                {promptData.landmarks && promptData.landmarks.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    <strong>{language === "vi" ? "📍 Địa danh nổi tiếng: " : "📍 Famous Landmarks: "}</strong>
                    <ul className="list-disc list-inside mt-1 space-y-0.5">
                      {promptData.landmarks.map((lm, idx) => (
                        <li key={idx}>{lm}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Suggested Elements */}
                {promptData.suggested_elements && promptData.suggested_elements.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {promptData.suggested_elements.map((el, idx) => (
                      <Badge 
                        key={idx} 
                        variant="outline" 
                        className="text-xs cursor-pointer hover:bg-primary/10"
                        onClick={() => setEditablePrompt(prev => `${prev}, ${el}`)}
                      >
                        + {el}
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Editable Prompt */}
                <div>
                  <Label className="text-xs font-medium mb-1 block">
                    {language === "vi" ? "Prompt (chỉnh sửa trước khi tạo ảnh):" : "Prompt (edit before generating):"}
                  </Label>
                  <Textarea
                    value={editablePrompt}
                    onChange={(e) => setEditablePrompt(e.target.value)}
                    className="min-h-[120px] resize-none text-sm"
                    disabled={isGenerating}
                    placeholder={language === "vi" 
                      ? "Thêm bớt nội dung theo ý muốn..." 
                      : "Add or remove content as desired..."
                    }
                  />
                </div>

                <p className="text-xs text-muted-foreground">
                  {language === "vi" 
                    ? "💡 Click vào các badge ở trên để thêm vào prompt, hoặc tự chỉnh sửa" 
                    : "💡 Click badges above to add to prompt, or edit manually"
                  }
                </p>
              </Card>
            )}

            {/* Action Buttons */}
            <div className="flex gap-2">
              {/* Step 1 Button: Build Prompt */}
              {!showPromptEditor && (
                <Button
                  onClick={handleBuildPrompt}
                  disabled={isBuildingPrompt || isGenerating || !location.trim()}
                  className="flex-1"
                  size="lg"
                  variant="outline"
                >
                  {isBuildingPrompt ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {language === "vi" ? "Đang phân tích..." : "Analyzing..."}
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4 mr-2" />
                      {language === "vi" ? "Bước 1: AI Phân tích" : "Step 1: AI Analyze"}
                    </>
                  )}
                </Button>
              )}

              {/* Re-analyze Button - Shows when location/style changed */}
              {showPromptEditor && needsReanalyze && (
                <Button
                  onClick={handleBuildPrompt}
                  disabled={isBuildingPrompt || isGenerating || !location.trim()}
                  size="lg"
                  variant="secondary"
                >
                  {isBuildingPrompt ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 mr-2" />
                  )}
                  {language === "vi" ? "Phân tích lại" : "Re-analyze"}
                </Button>
              )}

              {/* Step 2 Button: Generate */}
              {showPromptEditor && (
                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating || !editablePrompt.trim() || availableCredits < creditsNeeded}
                  className="flex-1"
                  size="lg"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {isGenerating
                    ? language === "vi"
                      ? `Đang tạo ${currentGeneratingIndex}/${selectedStyles.length}...`
                      : `Generating ${currentGeneratingIndex}/${selectedStyles.length}...`
                    : language === "vi"
                    ? `Bước 2: Tạo ${selectedStyles.length} ảnh (${creditsNeeded} credits)`
                    : `Step 2: Generate ${selectedStyles.length} (${creditsNeeded} credits)`}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Right Panel - Result */}
      <Card className="p-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-base font-semibold">
              {language === "vi" ? "Kết quả" : "Result"}
              {generatedImages.length > 1 && ` (${generatedImages.length} ảnh)`}
            </Label>
            {generatedImages.length > 0 && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleReset}>
                  <RotateCcw className="w-4 h-4 mr-1" />
                  {language === "vi" ? "Tạo mới" : "New"}
                </Button>
                {generatedImages.length > 1 && (
                  <Button variant="outline" size="sm" onClick={handleDownloadAll}>
                    <Download className="w-4 h-4 mr-1" />
                    {language === "vi" ? "Tải tất cả" : "Download All"}
                  </Button>
                )}
              </div>
            )}
          </div>

          {isGenerating ? (
            <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
              <div className="text-center px-8 w-full max-w-xs">
                <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                <p className="text-sm font-medium text-foreground mb-2">
                  {language === "vi" 
                    ? `Đang tạo bản đồ ${currentGeneratingIndex}/${selectedStyles.length}...` 
                    : `Creating map ${currentGeneratingIndex}/${selectedStyles.length}...`
                  }
                </p>
                <Progress value={progress} className="mb-2" />
                <p className="text-xs text-muted-foreground">
                  {Math.round(progress)}% {language === "vi" ? "hoàn thành" : "complete"}
                </p>
              </div>
            </div>
          ) : generatedImages.length > 0 ? (
            <div className="space-y-4">
              {/* Image Gallery */}
              <div className={`grid gap-4 ${generatedImages.length === 1 ? '' : 'grid-cols-1 md:grid-cols-2'}`}>
                {generatedImages.map((img, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="text-xs">
                        {img.styleName}
                      </Badge>
                      <div className="flex gap-1">
                        {idx === 0 && (
                          <Button 
                            variant="ghost" 
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setShowEditPrompt(!showEditPrompt)}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        <Button 
                          variant="ghost" 
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => handleDownload(img.imageUrl, img.styleName)}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                    <div className="rounded-lg overflow-hidden border border-border">
                      <img src={img.imageUrl} alt={`${img.styleName} Map`} className="w-full h-auto object-contain" />
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Edit Prompt Section */}
              {showEditPrompt && (
                <Card className="p-4 bg-muted/50 space-y-3">
                  <Label className="text-sm font-medium">
                    {language === "vi" ? "Chỉnh sửa bản đồ đầu tiên" : "Edit First Map"}
                  </Label>
                  <Textarea
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    placeholder={language === "vi" 
                      ? "VD: Thêm nhiều cây xanh hơn, đổi màu mái nhà thành đỏ..." 
                      : "E.g: Add more trees, change roof color to red..."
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
