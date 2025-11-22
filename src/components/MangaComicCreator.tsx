import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Download, Plus, Trash2, Wand2, Type, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { ProcessingProgress } from "@/components/ProcessingProgress";

type PanelLayout = "1panel" | "2vertical" | "2horizontal" | "3vertical" | "4grid" | "6grid";

interface Panel {
  id: string;
  image: string | null;
  prompt: string;
  speechBubbles: SpeechBubble[];
  isGenerating: boolean;
}

interface SpeechBubble {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const PANEL_LAYOUTS: Record<PanelLayout, { cols: number; rows: number; count: number }> = {
  "1panel": { cols: 1, rows: 1, count: 1 },
  "2vertical": { cols: 1, rows: 2, count: 2 },
  "2horizontal": { cols: 2, rows: 1, count: 2 },
  "3vertical": { cols: 1, rows: 3, count: 3 },
  "4grid": { cols: 2, rows: 2, count: 4 },
  "6grid": { cols: 2, rows: 3, count: 6 },
};

export const MangaComicCreator = () => {
  const { t, language } = useLanguage();
  const [layout, setLayout] = useState<PanelLayout>("4grid");
  const [panels, setPanels] = useState<Panel[]>([]);
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const initializePanels = (layoutType: PanelLayout) => {
    const { count } = PANEL_LAYOUTS[layoutType];
    const newPanels: Panel[] = Array.from({ length: count }, (_, i) => ({
      id: `panel-${i}`,
      image: null,
      prompt: "",
      speechBubbles: [],
      isGenerating: false,
    }));
    setPanels(newPanels);
    setSelectedPanelId(null);
  };

  const handleLayoutChange = (newLayout: PanelLayout) => {
    setLayout(newLayout);
    initializePanels(newLayout);
  };

  const handleImageUpload = (panelId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      toast.error(language === "vi" ? "Chỉ hỗ trợ JPG, PNG, WEBP" : "Only JPG, PNG, WEBP supported");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const imageData = event.target?.result as string;
      setPanels(prev => prev.map(p => p.id === panelId ? { ...p, image: imageData } : p));
      toast.success(language === "vi" ? "Đã tải ảnh lên" : "Image uploaded");
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateMangaStyle = async (panelId: string) => {
    const panel = panels.find(p => p.id === panelId);
    if (!panel?.image) {
      toast.error(language === "vi" ? "Vui lòng tải ảnh lên trước" : "Please upload an image first");
      return;
    }

    setPanels(prev => prev.map(p => p.id === panelId ? { ...p, isGenerating: true } : p));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const mangaPrompt = `Transform this image into manga/Japanese comic style with: black and white line art, screentone shading, dramatic inking, bold outlines, expressive characters, high contrast, detailed backgrounds, professional manga artwork quality. ${panel.prompt}`;

      const { data, error } = await supabase.functions.invoke("generate-style-preview", {
        body: {
          baseImage: panel.image,
          styleDescription: mangaPrompt,
          width: 512,
          height: 512,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || "Generation failed");
      }

      if (data?.previewImage) {
        setPanels(prev => prev.map(p => 
          p.id === panelId ? { ...p, image: data.previewImage, isGenerating: false } : p
        ));
        toast.success(language === "vi" ? "Đã tạo phong cách manga!" : "Manga style generated!");
      }
    } catch (error: any) {
      console.error("Manga generation error:", error);
      toast.error(error.message || (language === "vi" ? "Không thể tạo manga" : "Failed to generate manga"));
      setPanels(prev => prev.map(p => p.id === panelId ? { ...p, isGenerating: false } : p));
    }
  };

  const addSpeechBubble = (panelId: string) => {
    setPanels(prev => prev.map(p => {
      if (p.id === panelId) {
        return {
          ...p,
          speechBubbles: [
            ...p.speechBubbles,
            {
              id: `bubble-${Date.now()}`,
              text: "",
              x: 50,
              y: 20,
              width: 150,
              height: 60,
            }
          ]
        };
      }
      return p;
    }));
  };

  const updateSpeechBubble = (panelId: string, bubbleId: string, updates: Partial<SpeechBubble>) => {
    setPanels(prev => prev.map(p => {
      if (p.id === panelId) {
        return {
          ...p,
          speechBubbles: p.speechBubbles.map(b => b.id === bubbleId ? { ...b, ...updates } : b)
        };
      }
      return p;
    }));
  };

  const removeSpeechBubble = (panelId: string, bubbleId: string) => {
    setPanels(prev => prev.map(p => {
      if (p.id === panelId) {
        return {
          ...p,
          speechBubbles: p.speechBubbles.filter(b => b.id !== bubbleId)
        };
      }
      return p;
    }));
  };

  const exportComic = async () => {
    if (panels.length === 0 || panels.every(p => !p.image)) {
      toast.error(language === "vi" ? "Không có ảnh để xuất" : "No images to export");
      return;
    }

    setIsExporting(true);
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported");

      const { cols, rows } = PANEL_LAYOUTS[layout];
      const panelWidth = 512;
      const panelHeight = 512;
      const gap = 10;

      canvas.width = cols * panelWidth + (cols - 1) * gap;
      canvas.height = rows * panelHeight + (rows - 1) * gap;

      // White background
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw panels
      for (let i = 0; i < panels.length; i++) {
        const panel = panels[i];
        if (!panel.image) continue;

        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = col * (panelWidth + gap);
        const y = row * (panelHeight + gap);

        // Draw image
        const img = new Image();
        img.src = panel.image;
        await new Promise((resolve) => {
          img.onload = resolve;
        });
        ctx.drawImage(img, x, y, panelWidth, panelHeight);

        // Draw speech bubbles
        panel.speechBubbles.forEach(bubble => {
          const bubbleX = x + (bubble.x / 100) * panelWidth;
          const bubbleY = y + (bubble.y / 100) * panelHeight;
          const bubbleW = (bubble.width / 100) * panelWidth;
          const bubbleH = (bubble.height / 100) * panelHeight;

          // Bubble background
          ctx.fillStyle = "white";
          ctx.strokeStyle = "black";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(bubbleX + bubbleW / 2, bubbleY + bubbleH / 2, bubbleW / 2, bubbleH / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Text
          ctx.fillStyle = "black";
          ctx.font = "bold 14px Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const words = bubble.text.split(" ");
          let line = "";
          let lineY = bubbleY + bubbleH / 2 - 10;
          words.forEach((word, idx) => {
            const testLine = line + word + " ";
            const metrics = ctx.measureText(testLine);
            if (metrics.width > bubbleW - 20 && idx > 0) {
              ctx.fillText(line, bubbleX + bubbleW / 2, lineY);
              line = word + " ";
              lineY += 20;
            } else {
              line = testLine;
            }
          });
          ctx.fillText(line, bubbleX + bubbleW / 2, lineY);
        });
      }

      // Download
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `manga-comic-${Date.now()}.png`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(language === "vi" ? "Đã xuất truyện tranh!" : "Comic exported!");
      });
    } catch (error: any) {
      console.error("Export error:", error);
      toast.error(error.message || (language === "vi" ? "Lỗi xuất file" : "Export failed"));
    } finally {
      setIsExporting(false);
    }
  };

  const selectedPanel = panels.find(p => p.id === selectedPanelId);

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="space-y-4">
          <div>
            <Label>{language === "vi" ? "Bố cục khung truyện" : "Panel Layout"}</Label>
            <Select value={layout} onValueChange={(v) => handleLayoutChange(v as PanelLayout)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1panel">{language === "vi" ? "1 khung" : "1 Panel"}</SelectItem>
                <SelectItem value="2vertical">{language === "vi" ? "2 khung dọc" : "2 Panels (Vertical)"}</SelectItem>
                <SelectItem value="2horizontal">{language === "vi" ? "2 khung ngang" : "2 Panels (Horizontal)"}</SelectItem>
                <SelectItem value="3vertical">{language === "vi" ? "3 khung dọc" : "3 Panels (Vertical)"}</SelectItem>
                <SelectItem value="4grid">{language === "vi" ? "4 khung lưới" : "4 Panels (Grid)"}</SelectItem>
                <SelectItem value="6grid">{language === "vi" ? "6 khung lưới" : "6 Panels (Grid)"}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2">
            <Button onClick={exportComic} disabled={isExporting} className="flex-1">
              <Download className="w-4 h-4 mr-2" />
              {isExporting ? (language === "vi" ? "Đang xuất..." : "Exporting...") : (language === "vi" ? "Xuất truyện tranh" : "Export Comic")}
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panels Preview */}
        <Card className="p-4">
          <h3 className="font-semibold mb-4">{language === "vi" ? "Khung truyện" : "Comic Panels"}</h3>
          <div 
            className="grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${PANEL_LAYOUTS[layout].cols}, 1fr)`,
              gridTemplateRows: `repeat(${PANEL_LAYOUTS[layout].rows}, 1fr)`,
            }}
          >
            {panels.map((panel, idx) => (
              <div
                key={panel.id}
                className={`relative border-2 rounded-lg overflow-hidden cursor-pointer transition-all ${
                  selectedPanelId === panel.id ? "border-primary ring-2 ring-primary" : "border-border hover:border-primary/50"
                }`}
                style={{ aspectRatio: "1/1" }}
                onClick={() => setSelectedPanelId(panel.id)}
              >
                {panel.image ? (
                  <div className="relative w-full h-full">
                    <img src={panel.image} alt={`Panel ${idx + 1}`} className="w-full h-full object-cover" />
                    {panel.speechBubbles.map(bubble => (
                      <div
                        key={bubble.id}
                        className="absolute bg-white border-2 border-black rounded-full flex items-center justify-center p-2"
                        style={{
                          left: `${bubble.x}%`,
                          top: `${bubble.y}%`,
                          width: `${bubble.width}px`,
                          height: `${bubble.height}px`,
                        }}
                      >
                        <p className="text-xs font-bold text-center line-clamp-2">{bubble.text || "..."}</p>
                      </div>
                    ))}
                    {panel.isGenerating && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <ProcessingProgress isProcessing={true} />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center">
                    <div className="text-center">
                      <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-xs text-muted-foreground">{language === "vi" ? "Khung" : "Panel"} {idx + 1}</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Panel Editor */}
        <Card className="p-4">
          <h3 className="font-semibold mb-4">
            {selectedPanel 
              ? `${language === "vi" ? "Chỉnh sửa khung" : "Edit Panel"} ${panels.indexOf(selectedPanel) + 1}` 
              : (language === "vi" ? "Chọn khung để chỉnh sửa" : "Select a panel to edit")}
          </h3>
          
          {selectedPanel ? (
            <Tabs defaultValue="image" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="image">{language === "vi" ? "Hình ảnh" : "Image"}</TabsTrigger>
                <TabsTrigger value="speech">{language === "vi" ? "Lời thoại" : "Speech"}</TabsTrigger>
              </TabsList>

              <TabsContent value="image" className="space-y-4">
                <div>
                  <Label>{language === "vi" ? "Tải ảnh lên" : "Upload Image"}</Label>
                  <input
                    ref={el => fileInputRefs.current[selectedPanel.id] = el}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(selectedPanel.id, e)}
                  />
                  <Button
                    variant="outline"
                    className="w-full mt-2"
                    onClick={() => fileInputRefs.current[selectedPanel.id]?.click()}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {language === "vi" ? "Chọn ảnh" : "Choose Image"}
                  </Button>
                </div>

                <div>
                  <Label>{language === "vi" ? "Mô tả thêm (tuỳ chọn)" : "Additional Description (Optional)"}</Label>
                  <Textarea
                    value={selectedPanel.prompt}
                    onChange={(e) => setPanels(prev => prev.map(p => 
                      p.id === selectedPanel.id ? { ...p, prompt: e.target.value } : p
                    ))}
                    placeholder={language === "vi" ? "Mô tả chi tiết cảnh, nhân vật, cảm xúc..." : "Describe scene, characters, emotions..."}
                    rows={3}
                  />
                </div>

                <Button
                  onClick={() => handleGenerateMangaStyle(selectedPanel.id)}
                  disabled={!selectedPanel.image || selectedPanel.isGenerating}
                  className="w-full"
                >
                  <Wand2 className="w-4 h-4 mr-2" />
                  {selectedPanel.isGenerating 
                    ? (language === "vi" ? "Đang tạo..." : "Generating...") 
                    : (language === "vi" ? "Tạo phong cách Manga" : "Generate Manga Style")}
                </Button>
              </TabsContent>

              <TabsContent value="speech" className="space-y-4">
                <Button
                  onClick={() => addSpeechBubble(selectedPanel.id)}
                  variant="outline"
                  className="w-full"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  {language === "vi" ? "Thêm bong bóng thoại" : "Add Speech Bubble"}
                </Button>

                <div className="space-y-3 max-h-[400px] overflow-y-auto">
                  {selectedPanel.speechBubbles.map((bubble, idx) => (
                    <Card key={bubble.id} className="p-3">
                      <div className="flex items-center justify-between mb-2">
                        <Label className="text-sm">{language === "vi" ? "Lời thoại" : "Speech"} {idx + 1}</Label>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => removeSpeechBubble(selectedPanel.id, bubble.id)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                      <Textarea
                        value={bubble.text}
                        onChange={(e) => updateSpeechBubble(selectedPanel.id, bubble.id, { text: e.target.value })}
                        placeholder={language === "vi" ? "Nhập lời thoại..." : "Enter dialogue..."}
                        rows={2}
                        className="mb-2"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs">{language === "vi" ? "Vị trí X (%)" : "Position X (%)"}</Label>
                          <Input
                            type="number"
                            value={bubble.x}
                            onChange={(e) => updateSpeechBubble(selectedPanel.id, bubble.id, { x: Number(e.target.value) })}
                            min={0}
                            max={100}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">{language === "vi" ? "Vị trí Y (%)" : "Position Y (%)"}</Label>
                          <Input
                            type="number"
                            value={bubble.y}
                            onChange={(e) => updateSpeechBubble(selectedPanel.id, bubble.id, { y: Number(e.target.value) })}
                            min={0}
                            max={100}
                          />
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          ) : (
            <div className="text-center text-muted-foreground py-8">
              {language === "vi" ? "Nhấp vào một khung bên trái để bắt đầu chỉnh sửa" : "Click a panel on the left to start editing"}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
