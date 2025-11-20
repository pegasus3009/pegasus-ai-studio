import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sparkles, Copy, History, Heart, Trash2, RefreshCw, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";

const PROMPT_TEMPLATES = {
  portrait: {
    vi: [
      "Chân dung nghệ thuật, ánh sáng mềm mại, biểu cảm tự nhiên, chiều sâu nông",
      "Chân dung phong cách điện ảnh, ánh sáng kịch tính, tông màu điện ảnh",
      "Chân dung phong cách studio, ánh sáng chuyên nghiệp, nền tối giản",
    ],
    en: [
      "Artistic portrait, soft lighting, natural expression, shallow depth",
      "Cinematic portrait style, dramatic lighting, cinematic color grading",
      "Studio portrait style, professional lighting, minimalist background",
    ],
  },
  landscape: {
    vi: [
      "Phong cảnh thiên nhiên ngoạn mục, giờ vàng, màu sắc rực rỡ, độ phân giải cao",
      "Cảnh quan núi non hùng vĩ, mây mù bao phủ, ánh sáng tầng tầng",
      "Phong cảnh biển tĩnh lặng, hoàng hôn, phản chiếu hoàn hảo",
    ],
    en: [
      "Spectacular natural landscape, golden hour, vibrant colors, high resolution",
      "Majestic mountain scenery, misty clouds, layered lighting",
      "Serene seascape, sunset, perfect reflections",
    ],
  },
  product: {
    vi: [
      "Chụp sản phẩm chuyên nghiệp, ánh sáng studio, nền trắng sạch",
      "Chụp sản phẩm sáng tạo, góc độc đáo, ánh sáng kịch tính",
      "Chụp sản phẩm phong cách tối giản, nền đơn sắc, tập trung vào chi tiết",
    ],
    en: [
      "Professional product photography, studio lighting, clean white background",
      "Creative product shot, unique angle, dramatic lighting",
      "Minimalist product style, monochrome background, focus on details",
    ],
  },
  art: {
    vi: [
      "Tranh sơn dầu cổ điển, nét cọ tinh tế, màu sắc phong phú",
      "Nghệ thuật số hiện đại, màu sắc rực rỡ, chi tiết phức tạp",
      "Tranh vẽ tay thủy mặc, phong cách nhẹ nhàng, tối giản",
    ],
    en: [
      "Classic oil painting, fine brushstrokes, rich colors",
      "Modern digital art, vibrant colors, intricate details",
      "Hand-painted watercolor, soft style, minimalist",
    ],
  },
  anime: {
    vi: [
      "Phong cách anime chất lượng cao, màu sắc rực rỡ, line art sắc nét",
      "Anime phong cách studio, ánh sáng đẹp, composition nghệ thuật",
      "Manga style, dramatic expressions, dynamic pose",
    ],
    en: [
      "High quality anime style, vibrant colors, sharp line art",
      "Studio anime style, beautiful lighting, artistic composition",
      "Manga style, dramatic expressions, dynamic pose",
    ],
  },
  realistic: {
    vi: [
      "Siêu thực, chi tiết cực cao, 8K, chất lượng tuyệt vời",
      "Chụp ảnh chuyên nghiệp, máy ảnh DSLR, bokeh đẹp",
      "Photorealistic, natural lighting, ultra sharp, masterpiece",
    ],
    en: [
      "Ultra realistic, extremely detailed, 8K, exceptional quality",
      "Professional photography, DSLR camera, beautiful bokeh",
      "Photorealistic, natural lighting, ultra sharp, masterpiece",
    ],
  },
};

interface PromptHistory {
  id: string;
  original_prompt: string;
  enhanced_prompt: string | null;
  category: string | null;
  is_favorite: boolean;
  created_at: string;
}

interface PromptEnhancerProps {
  onRunPrompt?: (prompt: string) => void;
}

export function PromptEnhancer({ onRunPrompt }: PromptEnhancerProps) {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [enhancedPrompt, setEnhancedPrompt] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [history, setHistory] = useState<PromptHistory[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (user) {
      loadHistory();
    }
  }, [user]);

  const loadHistory = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("prompt_history")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Error loading history:", error);
    } else {
      setHistory(data || []);
    }
  };

  const handleEnhance = async () => {
    if (!prompt.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập prompt" : "Please enter a prompt");
      return;
    }

    setIsEnhancing(true);

    try {
      const { data, error } = await supabase.functions.invoke("enhance-prompt", {
        body: {
          prompt,
          category: selectedCategory,
          language,
        },
      });

      if (error) throw error;

      if (data?.enhancedPrompt) {
        setEnhancedPrompt(data.enhancedPrompt);
        toast.success(language === "vi" ? "Đã nâng cấp prompt!" : "Prompt enhanced!");
      } else {
        throw new Error("No enhanced prompt received");
      }
    } catch (error: any) {
      console.error("Error enhancing prompt:", error);
      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit, please try again later");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể nâng cấp prompt" : "Failed to enhance prompt");
      }
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleSaveToHistory = async () => {
    if (!user || !prompt || !enhancedPrompt) return;

    try {
      const { error } = await supabase.from("prompt_history").insert({
        user_id: user.id,
        original_prompt: prompt,
        enhanced_prompt: enhancedPrompt,
        category: selectedCategory,
      });

      if (error) throw error;

      toast.success(language === "vi" ? "Đã lưu vào lịch sử!" : "Saved to history!");
      loadHistory();
    } catch (error) {
      console.error("Error saving to history:", error);
      toast.error(language === "vi" ? "Không thể lưu" : "Failed to save");
    }
  };

  const handleCopyPrompt = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(language === "vi" ? "Đã copy!" : "Copied!");
  };

  const handleToggleFavorite = async (id: string, currentState: boolean) => {
    try {
      const { error } = await supabase
        .from("prompt_history")
        .update({ is_favorite: !currentState })
        .eq("id", id);

      if (error) throw error;

      loadHistory();
      toast.success(
        !currentState
          ? language === "vi"
            ? "Đã thêm vào yêu thích"
            : "Added to favorites"
          : language === "vi"
          ? "Đã xóa khỏi yêu thích"
          : "Removed from favorites"
      );
    } catch (error) {
      console.error("Error toggling favorite:", error);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      const { error } = await supabase.from("prompt_history").delete().eq("id", id);

      if (error) throw error;

      loadHistory();
      toast.success(language === "vi" ? "Đã xóa" : "Deleted");
    } catch (error) {
      console.error("Error deleting history:", error);
    }
  };

  const handleUseTemplate = (template: string) => {
    setPrompt(template);
  };

  const handleUseFromHistory = (item: PromptHistory) => {
    setPrompt(item.original_prompt);
    if (item.enhanced_prompt) {
      setEnhancedPrompt(item.enhanced_prompt);
    }
    if (item.category) {
      setSelectedCategory(item.category);
    }
    setShowHistory(false);
  };

  const categories = Object.keys(PROMPT_TEMPLATES);

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="space-y-4">
          {/* Category Selection */}
          <div>
            <Label className="text-base font-semibold mb-3 block">
              {language === "vi" ? "Chọn loại ảnh" : "Select Image Type"}
            </Label>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {categories.map((cat) => (
                <Button
                  key={cat}
                  variant={selectedCategory === cat ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedCategory(cat === selectedCategory ? null : cat)}
                  className="capitalize"
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          {/* Prompt Templates */}
          {selectedCategory && (
            <div>
              <Label className="text-sm font-medium mb-2 block">
                {language === "vi" ? "Mẫu prompt" : "Prompt Templates"}
              </Label>
              <div className="space-y-2">
                {PROMPT_TEMPLATES[selectedCategory as keyof typeof PROMPT_TEMPLATES][language].map(
                  (template, idx) => (
                    <Button
                      key={idx}
                      variant="outline"
                      size="sm"
                      onClick={() => handleUseTemplate(template)}
                      className="w-full justify-start text-left h-auto py-2 px-3 text-xs"
                    >
                      {template}
                    </Button>
                  )
                )}
              </div>
            </div>
          )}

          {/* Input Prompt */}
          <div>
            <Label htmlFor="input-prompt" className="text-base font-semibold mb-2 block">
              {language === "vi" ? "Prompt của bạn" : "Your Prompt"}
            </Label>
            <Textarea
              id="input-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                language === "vi"
                  ? "Nhập prompt bạn muốn nâng cấp..."
                  : "Enter the prompt you want to enhance..."
              }
              className="min-h-[100px] resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button onClick={handleEnhance} disabled={isEnhancing || !prompt.trim()} className="flex-1">
              <Sparkles className="w-4 h-4 mr-2" />
              {isEnhancing
                ? language === "vi"
                  ? "Đang xử lý..."
                  : "Enhancing..."
                : language === "vi"
                ? "Nâng cấp prompt"
                : "Enhance Prompt"}
            </Button>
            <Button variant="outline" onClick={() => setShowHistory(!showHistory)}>
              <History className="w-4 h-4" />
            </Button>
          </div>

          {/* Enhanced Prompt Result */}
          {enhancedPrompt && (
            <div className="space-y-2 animate-fade-in">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">
                  {language === "vi" ? "Prompt đã nâng cấp" : "Enhanced Prompt"}
                </Label>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => handleCopyPrompt(enhancedPrompt)}>
                    <Copy className="w-4 h-4 mr-1" />
                    {language === "vi" ? "Copy" : "Copy"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleSaveToHistory}>
                    <Heart className="w-4 h-4 mr-1" />
                    {language === "vi" ? "Lưu" : "Save"}
                  </Button>
                </div>
              </div>
              <Card className="p-4 bg-muted/50">
                <p className="text-sm whitespace-pre-wrap">{enhancedPrompt}</p>
              </Card>
              
              {/* Run Prompt Button */}
              {onRunPrompt && (
                <Button 
                  onClick={() => onRunPrompt(enhancedPrompt)} 
                  className="w-full"
                  size="lg"
                >
                  <Play className="w-4 h-4 mr-2" />
                  {language === "vi" ? "Chạy Prompt mới" : "Run New Prompt"}
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* History Panel */}
      {showHistory && user && (
        <Card className="p-6 animate-fade-in">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">
                {language === "vi" ? "Lịch sử prompts" : "Prompt History"}
              </h3>
              <Button variant="ghost" size="sm" onClick={loadHistory}>
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>

            {history.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                {language === "vi" ? "Chưa có lịch sử" : "No history yet"}
              </p>
            ) : (
              <div className="space-y-3">
                {history.map((item) => (
                  <Card
                    key={item.id}
                    className="p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => handleUseFromHistory(item)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-1">
                        {item.category && (
                          <Badge variant="outline" className="text-xs capitalize mb-1">
                            {item.category}
                          </Badge>
                        )}
                        <p className="text-sm font-medium line-clamp-2">{item.original_prompt}</p>
                        {item.enhanced_prompt && (
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            → {item.enhanced_prompt}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(item.id, item.is_favorite);
                          }}
                        >
                          <Heart
                            className={`w-4 h-4 ${item.is_favorite ? "fill-red-500 text-red-500" : ""}`}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteHistory(item.id);
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
