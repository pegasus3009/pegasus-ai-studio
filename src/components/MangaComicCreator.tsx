import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Upload, Download, Plus, Trash2, Wand2, Type, X, Grip, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { ProcessingProgress } from "@/components/ProcessingProgress";

type PanelLayout = "1panel" | "2vertical" | "2horizontal" | "3vertical" | "3horizontal" | "4grid" | "6grid" | "l-shape" | "circular-4" | "z-pattern";

interface Panel {
  id: string;
  image: string | null;
  prompt: string;
  speechBubbles: SpeechBubble[];
  isGenerating: boolean;
  gridArea?: string;
}

interface SpeechBubble {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isDragging?: boolean;
}

const PANEL_LAYOUTS: Record<PanelLayout, { cols?: number; rows?: number; count: number; gridTemplate?: string; areas?: string[] }> = {
  "1panel": { cols: 1, rows: 1, count: 1 },
  "2vertical": { cols: 1, rows: 2, count: 2 },
  "2horizontal": { cols: 2, rows: 1, count: 2 },
  "3vertical": { cols: 1, rows: 3, count: 3 },
  "3horizontal": { cols: 3, rows: 1, count: 3 },
  "4grid": { cols: 2, rows: 2, count: 4 },
  "6grid": { cols: 2, rows: 3, count: 6 },
  "l-shape": { 
    count: 3,
    gridTemplate: "1fr 1fr / 1fr 1fr",
    areas: ["0 / 0 / 2 / 1", "0 / 1 / 1 / 2", "1 / 1 / 2 / 2"]
  },
  "circular-4": {
    count: 4,
    gridTemplate: "1fr 1fr / 1fr 1fr",
    areas: ["0 / 0 / 1 / 1", "0 / 1 / 1 / 2", "1 / 1 / 2 / 2", "1 / 0 / 2 / 1"]
  },
  "z-pattern": {
    count: 3,
    gridTemplate: "1fr 1fr / 1fr 1fr 1fr",
    areas: ["0 / 0 / 1 / 3", "1 / 1 / 2 / 3", "1 / 0 / 2 / 1"]
  },
};

export const MangaComicCreator = () => {
  const { t, language } = useLanguage();
  const [layout, setLayout] = useState<PanelLayout>("4grid");
  const [panels, setPanels] = useState<Panel[]>([]);
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [selectedBubbleId, setSelectedBubbleId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [draggedBubble, setDraggedBubble] = useState<{ panelId: string; bubbleId: string; startX: number; startY: number } | null>(null);
  
  // AI Story Mode states
  const [storyPrompt, setStoryPrompt] = useState('');
  const [characterRefs, setCharacterRefs] = useState<string[]>([]);
  const [characters, setCharacters] = useState<Array<{
    id: string;
    name: string;
    physicalTraits: string;
    outfit: string;
    personality: string;
  }>>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [storyPages, setStoryPages] = useState<any[]>([]);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [storyContext, setStoryContext] = useState('');
  const [colorMode, setColorMode] = useState<'color' | 'blackAndWhite'>('blackAndWhite');
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStartTime, setGenerationStartTime] = useState<number | null>(null);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const panelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const characterRefInputRef = useRef<HTMLInputElement | null>(null);

  const initializePanels = (layoutType: PanelLayout) => {
    const layoutConfig = PANEL_LAYOUTS[layoutType];
    const { count, areas } = layoutConfig;
    const newPanels: Panel[] = Array.from({ length: count }, (_, i) => ({
      id: `panel-${i}`,
      image: null,
      prompt: "",
      speechBubbles: [],
      isGenerating: false,
      gridArea: areas?.[i],
    }));
    setPanels(newPanels);
    setSelectedPanelId(null);
    setSelectedBubbleId(null);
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
        setPanels(prev => prev.map(p => p.id === panelId ? { ...p, isGenerating: false } : p));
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
        const errorMsg = data?.error || error?.message || "Generation failed";
        
        // Check for regional restriction
        if (errorMsg.toLowerCase().includes("not available in your") || 
            errorMsg.toLowerCase().includes("region") ||
            errorMsg.toLowerCase().includes("country")) {
          throw new Error(
            language === "vi" 
              ? "Tính năng tạo phong cách manga tự động không khả dụng ở khu vực của bạn do hạn chế từ nhà cung cấp AI. Vui lòng tải ảnh đã được chỉnh sửa phong cách manga sẵn, hoặc sử dụng phần mềm chỉnh sửa ảnh bên ngoài để tạo phong cách manga trước khi tải lên." 
              : "Automatic manga style generation is not available in your region due to AI provider restrictions. Please upload pre-styled manga images, or use external image editing software to create manga style before uploading."
          );
        }
        
        throw new Error(errorMsg);
      }

      if (data?.previewImage) {
        setPanels(prev => prev.map(p => 
          p.id === panelId ? { ...p, image: data.previewImage, isGenerating: false } : p
        ));
        toast.success(language === "vi" ? "Đã tạo phong cách manga!" : "Manga style generated!");
      }
    } catch (error: any) {
      console.error("Manga generation error:", error);
      
      // Show detailed error message
      const errorMessage = error.message || (language === "vi" ? "Không thể tạo manga" : "Failed to generate manga");
      toast.error(errorMessage, {
        duration: 8000,
        description: error.message?.includes("region") || error.message?.includes("country")
          ? (language === "vi" 
              ? "💡 Mẹo: Sử dụng ứng dụng chỉnh sửa ảnh như Photoshop, GIMP, hoặc các bộ lọc manga trực tuyến để tạo phong cách trước khi upload." 
              : "💡 Tip: Use image editing apps like Photoshop, GIMP, or online manga filters to create the style before uploading.")
          : undefined
      });
      
      setPanels(prev => prev.map(p => p.id === panelId ? { ...p, isGenerating: false } : p));
    }
  };

  const addSpeechBubble = (panelId: string) => {
    const newBubbleId = `bubble-${Date.now()}`;
    setPanels(prev => prev.map(p => {
      if (p.id === panelId) {
        return {
          ...p,
          speechBubbles: [
            ...p.speechBubbles,
            {
              id: newBubbleId,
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
    setSelectedBubbleId(newBubbleId);
  };

  const handleBubbleMouseDown = (e: React.MouseEvent, panelId: string, bubbleId: string) => {
    e.stopPropagation();
    const panelElement = panelRefs.current[panelId];
    if (!panelElement) return;

    const rect = panelElement.getBoundingClientRect();
    setDraggedBubble({
      panelId,
      bubbleId,
      startX: e.clientX,
      startY: e.clientY,
    });
    setSelectedBubbleId(bubbleId);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggedBubble) return;

    const panelElement = panelRefs.current[draggedBubble.panelId];
    if (!panelElement) return;

    const rect = panelElement.getBoundingClientRect();
    const deltaX = e.clientX - draggedBubble.startX;
    const deltaY = e.clientY - draggedBubble.startY;

    const deltaXPercent = (deltaX / rect.width) * 100;
    const deltaYPercent = (deltaY / rect.height) * 100;

    setPanels(prev => prev.map(p => {
      if (p.id === draggedBubble.panelId) {
        return {
          ...p,
          speechBubbles: p.speechBubbles.map(b => {
            if (b.id === draggedBubble.bubbleId) {
              const newX = Math.max(0, Math.min(100, b.x + deltaXPercent));
              const newY = Math.max(0, Math.min(100, b.y + deltaYPercent));
              return { ...b, x: newX, y: newY, isDragging: true };
            }
            return b;
          })
        };
      }
      return p;
    }));

    setDraggedBubble({
      ...draggedBubble,
      startX: e.clientX,
      startY: e.clientY,
    });
  };

  const handleMouseUp = () => {
    if (draggedBubble) {
      setPanels(prev => prev.map(p => ({
        ...p,
        speechBubbles: p.speechBubbles.map(b => ({ ...b, isDragging: false }))
      })));
    }
    setDraggedBubble(null);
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

  const handleCharacterRefUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const imageData = event.target?.result as string;
        setCharacterRefs(prev => [...prev, imageData]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeCharacterRef = (index: number) => {
    setCharacterRefs(prev => prev.filter((_, i) => i !== index));
  };

  const cancelStoryGeneration = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
      setIsGeneratingStory(false);
      setGenerationProgress(0);
      setGenerationStartTime(null);
      toast.info(language === "vi" ? "Đã hủy tạo truyện" : "Story generation cancelled");
    }
  };

  const generateStoryPage = async (isRetry = false) => {
    if (!storyPrompt.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập mô tả câu chuyện" : "Please enter story description");
      return;
    }

    // Create new AbortController for this request
    const controller = new AbortController();
    setAbortController(controller);
    setIsGeneratingStory(true);
    setGenerationProgress(0);
    setGenerationStartTime(Date.now());
    
    // Progress simulation
    const progressInterval = setInterval(() => {
      setGenerationProgress(prev => {
        if (prev >= 90) return prev;
        return prev + Math.random() * 10;
      });
    }, 1000);

    // Timeout after 60 seconds
    const timeoutId = setTimeout(() => {
      controller.abort();
      clearInterval(progressInterval);
      setIsGeneratingStory(false);
      setGenerationProgress(0);
      setGenerationStartTime(null);
      
      toast.error(
        language === "vi" 
          ? "Quá thời gian chờ. Vui lòng thử lại." 
          : "Request timeout. Please try again.",
        {
          duration: 6000,
          action: {
            label: language === "vi" ? "Thử lại" : "Retry",
            onClick: () => {
              setRetryCount(prev => prev + 1);
              generateStoryPage(true);
            }
          }
        }
      );
    }, 60000);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const layoutConfig = PANEL_LAYOUTS[layout];
      const numberOfPanels = layoutConfig.count;
      
      const characterDescriptions = characters.map(char => 
        `${char.name}: ${char.physicalTraits}. Outfit: ${char.outfit}. Personality: ${char.personality}`
      ).join('\n\n');

      const { data, error } = await supabase.functions.invoke("generate-manga-story", {
        body: {
          storyPrompt,
          characterDescriptions,
          numberOfPanels,
          pageNumber: currentPage,
          previousContext: storyContext,
          language
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      // Clear timeout on success
      clearTimeout(timeoutId);
      clearInterval(progressInterval);

      if (controller.signal.aborted) {
        return; // Request was cancelled
      }

      if (error || data?.error) {
        const errorMessage = data?.error || error?.message || "Story generation failed";
        
        // Handle specific error types
        if (errorMessage.includes("429") || errorMessage.includes("rate limit")) {
          throw new Error(
            language === "vi"
              ? "Quá nhiều yêu cầu. Vui lòng đợi 1-2 phút rồi thử lại."
              : "Too many requests. Please wait 1-2 minutes and try again."
          );
        }
        
        if (errorMessage.includes("402") || errorMessage.includes("credits")) {
          throw new Error(
            language === "vi"
              ? "Không đủ credits. Vui lòng nạp thêm credits để tiếp tục."
              : "Insufficient credits. Please add more credits to continue."
          );
        }
        
        throw new Error(errorMessage);
      }

      // Update story context for next page
      if (data.storyContext) {
        setStoryContext(data.storyContext);
      }

      // Initialize panels with generated story data
      const { areas } = layoutConfig;
      const newPanels: Panel[] = data.panels.map((panel: any, i: number) => ({
        id: `panel-${i}`,
        image: null,
        prompt: panel.prompt,
        speechBubbles: panel.dialogue.map((text: string, idx: number) => ({
          id: `bubble-${Date.now()}-${idx}`,
          text,
          x: 50 + (idx * 10),
          y: 20 + (idx * 35),
          width: 150,
          height: 60,
        })),
        isGenerating: false,
        gridArea: areas?.[i],
      }));

      setPanels(newPanels);
      setGenerationProgress(100);
      
      // Save page to history
      setStoryPages(prev => {
        const newPages = [...prev];
        newPages[currentPage - 1] = {
          panels: newPanels,
          nextPageSuggestion: data.nextPageSuggestion
        };
        return newPages;
      });

      // Reset retry count on success
      setRetryCount(0);

      toast.success(
        language === "vi" 
          ? `Đã tạo kịch bản trang ${currentPage}!` 
          : `Generated script for page ${currentPage}!`
      );
      
      // Update prompt field with next page suggestion
      if (data.nextPageSuggestion) {
        setStoryPrompt(data.nextPageSuggestion);
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      clearInterval(progressInterval);
      
      if (controller.signal.aborted) {
        return; // User cancelled, don't show error
      }
      
      console.error("Story generation error:", error);
      
      const shouldRetry = retryCount < 2 && !error.message?.includes("credits");
      
      toast.error(
        error.message || (language === "vi" ? "Không thể tạo kịch bản" : "Failed to generate story"),
        {
          duration: shouldRetry ? 8000 : 5000,
          description: shouldRetry 
            ? (language === "vi" 
                ? `Lần thử: ${retryCount + 1}/3. Bấm Thử lại để tiếp tục.`
                : `Attempt: ${retryCount + 1}/3. Click Retry to continue.`)
            : undefined,
          action: shouldRetry ? {
            label: language === "vi" ? "Thử lại" : "Retry",
            onClick: () => {
              setRetryCount(prev => prev + 1);
              setTimeout(() => generateStoryPage(true), 2000 * (retryCount + 1));
            }
          } : undefined
        }
      );
    } finally {
      clearTimeout(timeoutId);
      clearInterval(progressInterval);
      setIsGeneratingStory(false);
      setAbortController(null);
      
      setTimeout(() => {
        setGenerationProgress(0);
        setGenerationStartTime(null);
      }, 2000);
    }
  };

  const generateAllPanelImages = async () => {
    const panelsWithoutImages = panels.filter(p => !p.image && p.prompt);
    if (panelsWithoutImages.length === 0) {
      toast.error(language === "vi" ? "Tất cả khung đã có ảnh hoặc không có prompt" : "All panels have images or no prompts");
      return;
    }

    toast.info(
      language === "vi" 
        ? `Đang tạo ${panelsWithoutImages.length} ảnh manga...` 
        : `Generating ${panelsWithoutImages.length} manga images...`
    );

    for (const panel of panelsWithoutImages) {
      await generatePanelImage(panel.id);
    }
  };

  const generatePanelImage = async (panelId: string) => {
    const panel = panels.find(p => p.id === panelId);
    if (!panel?.prompt) {
      toast.error(language === "vi" ? "Vui lòng nhập prompt cho khung này" : "Please enter prompt for this panel");
      return;
    }

    setPanels(prev => prev.map(p => p.id === panelId ? { ...p, isGenerating: true } : p));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const characterDesc = characters.map(char => 
        `${char.name}: ${char.physicalTraits}, wearing ${char.outfit}`
      ).join('. ');
      
      const colorStyle = colorMode === 'blackAndWhite' 
        ? 'Black and white manga style with detailed ink work, cross-hatching, screentones, and strong contrast. No colors.' 
        : 'Full color manga/comic book art style with vibrant colors and professional coloring.';
      
      const mangaPrompt = `${colorStyle} Professional manga quality, detailed line art, expressive characters. ${panel.prompt}. ${characterDesc ? `Characters: ${characterDesc}` : ''}`;

      const { data, error } = await supabase.functions.invoke("generate-style-preview", {
        body: {
          prompt: mangaPrompt,
          width: 512,
          height: 512,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error || data?.error) {
        const errorMsg = data?.error || error?.message || "Generation failed";
        
        if (errorMsg.toLowerCase().includes("not available in your") || 
            errorMsg.toLowerCase().includes("region")) {
          throw new Error(
            language === "vi" 
              ? "Tính năng tạo ảnh AI không khả dụng ở khu vực của bạn. Vui lòng tải ảnh manga đã chuẩn bị sẵn." 
              : "AI image generation is not available in your region. Please upload pre-prepared manga images."
          );
        }
        
        throw new Error(errorMsg);
      }

      if (data?.imageUrl) {
        // Show notification about which model was used
        if (data.message) {
          toast.info(
            language === "vi"
              ? (data.modelUsed === 'google/gemini-2.5-flash-image-preview'
                  ? "Đang sử dụng model chất lượng tiêu chuẩn do hạn chế khu vực"
                  : "Đang sử dụng model Nano Banana 3 Pro chất lượng cao")
              : data.message,
            { duration: 3000 }
          );
        }
        
        setPanels(prev => prev.map(p => 
          p.id === panelId ? { ...p, image: data.imageUrl, isGenerating: false } : p
        ));
      }
    } catch (error: any) {
      console.error("Image generation error:", error);
      toast.error(error.message);
      setPanels(prev => prev.map(p => p.id === panelId ? { ...p, isGenerating: false } : p));
    }
  };

  const goToNextPage = () => {
    if (storyPages[currentPage]) {
      setCurrentPage(prev => prev + 1);
      setPanels(storyPages[currentPage].panels || []);
    } else {
      setCurrentPage(prev => prev + 1);
      initializePanels(layout);
    }
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(prev => prev - 1);
      if (storyPages[currentPage - 2]) {
        setPanels(storyPages[currentPage - 2].panels);
      } else {
        initializePanels(layout);
      }
    }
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
          // x, y are in percent (0-100), need to scale to panel size
          // width, height are in pixels, use directly
          // Note: In preview, bubble uses translate(-50%, -50%) to center, so adjust here
          const bubbleCenterX = x + (bubble.x / 100) * panelWidth;
          const bubbleCenterY = y + (bubble.y / 100) * panelHeight;
          const bubbleW = bubble.width;
          const bubbleH = bubble.height;
          
          // Calculate top-left position (accounting for center transform)
          const bubbleX = bubbleCenterX - bubbleW / 2;
          const bubbleY = bubbleCenterY - bubbleH / 2;

          // Bubble background
          ctx.fillStyle = "white";
          ctx.strokeStyle = "black";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(bubbleCenterX, bubbleCenterY, bubbleW / 2, bubbleH / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Text
          ctx.fillStyle = "black";
          ctx.font = "bold 14px Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const words = bubble.text.split(" ");
          let line = "";
          let lineY = bubbleCenterY - 10;
          words.forEach((word, idx) => {
            const testLine = line + word + " ";
            const metrics = ctx.measureText(testLine);
            if (metrics.width > bubbleW - 20 && idx > 0) {
              ctx.fillText(line, bubbleCenterX, lineY);
              line = word + " ";
              lineY += 20;
            } else {
              line = testLine;
            }
          });
          ctx.fillText(line, bubbleCenterX, lineY);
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
    <div className="space-y-6" onMouseMove={handleMouseMove} onMouseUp={handleMouseUp}>
      {/* AI Story Creator */}
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-6">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-bold text-foreground">
            {language === "vi" ? "AI Tạo Truyện Manga" : "AI Manga Story Creator"}
          </h2>
        </div>
        
        <div className="space-y-4">
          {/* Character References */}
          <div>
            <Label>{language === "vi" ? "Ảnh tham chiếu nhân vật (Không bắt buộc)" : "Character Reference Images (Optional)"}</Label>
                <div className="flex gap-2 mt-2">
                  <Button
                    onClick={() => characterRefInputRef.current?.click()}
                    variant="outline"
                    size="sm"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {language === "vi" ? "Tải ảnh nhân vật" : "Upload Character"}
                  </Button>
                  <input
                    ref={characterRefInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleCharacterRefUpload}
                  />
                </div>
                {characterRefs.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {characterRefs.map((ref, idx) => (
                      <div key={idx} className="relative">
                        <img src={ref} alt={`Character ${idx + 1}`} className="w-20 h-20 object-cover rounded border" />
                        <Button
                          size="icon"
                          variant="destructive"
                          className="absolute -top-2 -right-2 h-6 w-6"
                          onClick={() => removeCharacterRef(idx)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Character Definitions */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>{language === 'vi' ? 'Định nghĩa nhân vật' : 'Character Definitions'}</Label>
                  <Button
                    onClick={() => {
                      const newChar = {
                        id: Date.now().toString(),
                        name: '',
                        physicalTraits: '',
                        outfit: '',
                        personality: ''
                      };
                      setCharacters([...characters, newChar]);
                    }}
                    size="sm"
                    variant="outline"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    {language === 'vi' ? 'Thêm nhân vật' : 'Add Character'}
                  </Button>
                </div>
                
                {characters.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed rounded-lg">
                    <p className="text-muted-foreground">
                      {language === 'vi' 
                        ? 'Chưa có nhân vật nào. Nhấn "Thêm nhân vật" để bắt đầu.' 
                        : 'No characters defined. Click "Add Character" to start.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {characters.map((char, index) => (
                      <div key={char.id} className="p-4 border rounded-lg space-y-3 bg-card">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">
                            {language === 'vi' ? 'Nhân vật' : 'Character'} #{index + 1}
                          </span>
                          <Button
                            onClick={() => {
                              setCharacters(characters.filter(c => c.id !== char.id));
                            }}
                            size="sm"
                            variant="ghost"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                        
                        <div>
                          <Label>{language === 'vi' ? 'Tên nhân vật' : 'Character Name'}</Label>
                          <Input
                            value={char.name}
                            onChange={(e) => {
                              const updated = characters.map(c => 
                                c.id === char.id ? { ...c, name: e.target.value } : c
                              );
                              setCharacters(updated);
                            }}
                            placeholder={language === 'vi' ? 'Ví dụ: Akira' : 'e.g., Akira'}
                            className="mt-1"
                          />
                        </div>

                        <div>
                          <Label>{language === 'vi' ? 'Đặc điểm ngoại hình' : 'Physical Traits'}</Label>
                          <Textarea
                            value={char.physicalTraits}
                            onChange={(e) => {
                              const updated = characters.map(c => 
                                c.id === char.id ? { ...c, physicalTraits: e.target.value } : c
                              );
                              setCharacters(updated);
                            }}
                            placeholder={language === 'vi' 
                              ? 'Mô tả: màu tóc, mắt, chiều cao, dáng người...' 
                              : 'Describe: hair color, eyes, height, build...'}
                            className="min-h-[60px] mt-1"
                          />
                        </div>

                        <div>
                          <Label>{language === 'vi' ? 'Trang phục' : 'Outfit'}</Label>
                          <Textarea
                            value={char.outfit}
                            onChange={(e) => {
                              const updated = characters.map(c => 
                                c.id === char.id ? { ...c, outfit: e.target.value } : c
                              );
                              setCharacters(updated);
                            }}
                            placeholder={language === 'vi' 
                              ? 'Chi tiết về quần áo, phụ kiện...' 
                              : 'Details about clothing, accessories...'}
                            className="min-h-[60px] mt-1"
                          />
                        </div>

                        <div>
                          <Label>{language === 'vi' ? 'Tính cách' : 'Personality'}</Label>
                          <Textarea
                            value={char.personality}
                            onChange={(e) => {
                              const updated = characters.map(c => 
                                c.id === char.id ? { ...c, personality: e.target.value } : c
                              );
                              setCharacters(updated);
                            }}
                            placeholder={language === 'vi' 
                              ? 'Đặc điểm tính cách, thái độ...' 
                              : 'Personality traits, attitude...'}
                            className="min-h-[60px] mt-1"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

          {/* Story Prompt */}
          <div>
            <Label className="text-foreground font-semibold">
              {language === "vi" ? "📝 Prompt kịch bản" : "📝 Story Prompt"}
            </Label>
            <Textarea
              value={storyPrompt}
              onChange={(e) => setStoryPrompt(e.target.value)}
              placeholder={language === "vi" 
                ? "VD: Cô gái trẻ phát hiện mình có siêu năng lực kiểm soát thời gian. Cô quyết định sử dụng sức mạnh này để cứu bạn thân khỏi một tai nạn...\n\nGợi ý từ AI sẽ xuất hiện ở đây sau khi tạo trang."
                : "E.g., A young girl discovers she has the power to control time. She decides to use this power to save her best friend from an accident...\n\nAI suggestions will appear here after generating a page."}
              rows={5}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {language === "vi" 
                ? "💡 Sau mỗi trang, AI sẽ tự động gợi ý nội dung cho trang tiếp theo ở ô này" 
                : "💡 After each page, AI will automatically suggest content for the next page here"}
            </p>
          </div>

          {/* Color Style Option */}
          <div>
            <Label className="text-foreground">
              {language === "vi" ? "Phong cách màu sắc" : "Color Style"}
            </Label>
            <div className="flex gap-6 mt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="colorMode"
                  value="blackAndWhite"
                  checked={colorMode === 'blackAndWhite'}
                  onChange={(e) => setColorMode(e.target.value as 'color' | 'blackAndWhite')}
                  className="w-4 h-4 accent-primary"
                />
                <span className="text-sm text-foreground font-medium">
                  {language === "vi" ? "🖤 Trắng Đen" : "🖤 Black & White"}
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="colorMode"
                  value="color"
                  checked={colorMode === 'color'}
                  onChange={(e) => setColorMode(e.target.value as 'color' | 'blackAndWhite')}
                  className="w-4 h-4 accent-primary"
                />
                <span className="text-sm text-foreground font-medium">
                  {language === "vi" ? "🎨 Màu" : "🎨 Color"}
                </span>
              </label>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {language === "vi" 
                ? "Chọn phong cách màu sắc cho truyện của bạn" 
                : "Choose the color style for your manga"}
            </p>
          </div>

          {/* Layout and Page Controls */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>{language === "vi" ? "Bố cục khung truyện" : "Panel Layout"}</Label>
              <Select value={layout} onValueChange={(v) => setLayout(v as PanelLayout)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1panel">{language === "vi" ? "1 khung" : "1 Panel"}</SelectItem>
                  <SelectItem value="2vertical">{language === "vi" ? "2 khung dọc" : "2 Vertical"}</SelectItem>
                  <SelectItem value="2horizontal">{language === "vi" ? "2 khung ngang" : "2 Horizontal"}</SelectItem>
                  <SelectItem value="3vertical">{language === "vi" ? "3 khung dọc" : "3 Vertical"}</SelectItem>
                  <SelectItem value="3horizontal">{language === "vi" ? "3 khung ngang" : "3 Horizontal"}</SelectItem>
                  <SelectItem value="4grid">{language === "vi" ? "4 khung lưới" : "4 Grid"}</SelectItem>
                  <SelectItem value="6grid">{language === "vi" ? "6 khung lưới" : "6 Grid"}</SelectItem>
                  <SelectItem value="l-shape">{language === "vi" ? "Hình chữ L" : "L-Shape"}</SelectItem>
                  <SelectItem value="circular-4">{language === "vi" ? "4 khung tròn" : "Circular 4"}</SelectItem>
                  <SelectItem value="z-pattern">{language === "vi" ? "Hình chữ Z" : "Z-Pattern"}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{language === "vi" ? "Trang hiện tại" : "Current Page"}</Label>
              <div className="flex items-center gap-2 mt-2">
                <Button
                  onClick={goToPreviousPage}
                  disabled={currentPage === 1}
                  variant="outline"
                  size="icon"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <div className="flex-1 text-center font-semibold">
                  {language === "vi" ? "Trang" : "Page"} {currentPage}
                </div>
                <Button
                  onClick={goToNextPage}
                  variant="outline"
                  size="icon"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                <div className="flex gap-2">
                  <Button 
                    onClick={() => generateStoryPage()} 
                    disabled={isGeneratingStory || !storyPrompt.trim()}
                    className="flex-1"
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    {isGeneratingStory 
                      ? (language === "vi" ? "Đang tạo kịch bản..." : "Generating Script...")
                      : (language === "vi" ? "1. Tạo kịch bản trang" : "1. Generate Page Script")}
                  </Button>
                  {isGeneratingStory && (
                    <Button 
                      onClick={cancelStoryGeneration}
                      variant="destructive"
                      size="sm"
                      title={language === "vi" ? "Hủy tạo" : "Cancel"}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
                
                {/* Progress indicator */}
                {isGeneratingStory && (
                  <Card className="p-4 bg-muted/50">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">
                          {language === "vi" ? "Đang tạo kịch bản..." : "Generating script..."}
                        </span>
                        {generationStartTime && (
                          <span className="text-xs text-muted-foreground">
                            {Math.floor((Date.now() - generationStartTime) / 1000)}s / 60s
                          </span>
                        )}
                      </div>
                      <Progress value={generationProgress} className="h-2" />
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{Math.round(generationProgress)}% {language === "vi" ? "hoàn thành" : "complete"}</span>
                        {retryCount > 0 && (
                          <span>
                            {language === "vi" ? "Lần thử" : "Attempt"} {retryCount + 1}/3
                          </span>
                        )}
                      </div>
                    </div>
                  </Card>
                )}

                {panels.length > 0 && panels.some(p => p.prompt) && (
                  <div className="bg-primary/10 p-3 rounded-lg border border-primary/20">
                    <p className="text-xs font-semibold mb-2">
                      {language === "vi" ? "✅ Kịch bản đã tạo!" : "✅ Script Generated!"}
                    </p>
                    <p className="text-xs text-muted-foreground mb-3">
                      {language === "vi" 
                        ? "Bạn có thể xem và chỉnh sửa prompt của từng khung bên dưới, sau đó tạo ảnh cho tất cả khung hoặc từng khung riêng lẻ."
                        : "Review and edit prompts for each panel below, then generate images for all panels or individually."}
                    </p>
                    <div className="flex gap-2">
                      <Button 
                        onClick={generateAllPanelImages} 
                        disabled={panels.length === 0 || panels.every(p => p.isGenerating)}
                        variant="secondary"
                        className="flex-1"
                      >
                        <Wand2 className="w-4 h-4 mr-2" />
                        {language === "vi" ? "2. Tạo tất cả ảnh" : "2. Generate All Images"}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button 
                    onClick={exportComic} 
                    disabled={isExporting || !panels.some(p => p.image)} 
                    className="flex-1"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    {isExporting 
                      ? (language === "vi" ? "Đang xuất..." : "Exporting...") 
                      : (language === "vi" ? "3. Xuất truyện tranh" : "3. Export Comic")}
                  </Button>
                </div>
              </div>

              {/* Next Page Suggestion */}
              {storyPages[currentPage - 1]?.nextPageSuggestion && (
                <div className="bg-muted p-3 rounded-lg">
                  <p className="text-sm font-semibold mb-1">
                    {language === "vi" ? "💡 Gợi ý trang tiếp theo:" : "💡 Next Page Suggestion:"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {storyPages[currentPage - 1].nextPageSuggestion}
                  </p>
                </div>
              )}
            </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panels Preview */}
        <Card className="p-4">
          <h3 className="font-semibold mb-4">{language === "vi" ? "Khung truyện" : "Comic Panels"}</h3>
          <div 
            className="gap-2"
            style={{
              display: "grid",
              ...(PANEL_LAYOUTS[layout].gridTemplate 
                ? { 
                    gridTemplate: PANEL_LAYOUTS[layout].gridTemplate,
                    minHeight: "500px"
                  }
                : {
                    gridTemplateColumns: `repeat(${PANEL_LAYOUTS[layout].cols}, 1fr)`,
                    gridTemplateRows: `repeat(${PANEL_LAYOUTS[layout].rows}, 1fr)`,
                  }
              )
            }}
          >
            {panels.map((panel, idx) => (
              <div
                key={panel.id}
                ref={el => panelRefs.current[panel.id] = el}
                className={`relative border-2 rounded-lg overflow-hidden cursor-pointer transition-all ${
                  selectedPanelId === panel.id ? "border-primary ring-2 ring-primary" : "border-border hover:border-primary/50"
                }`}
                style={{ 
                  aspectRatio: PANEL_LAYOUTS[layout].gridTemplate ? undefined : "1/1",
                  gridArea: panel.gridArea,
                }}
                onClick={() => setSelectedPanelId(panel.id)}
              >
                {panel.image ? (
                  <div className="relative w-full h-full">
                    <img src={panel.image} alt={`Panel ${idx + 1}`} className="w-full h-full object-cover" />
                    {panel.speechBubbles.map(bubble => (
                      <div
                        key={bubble.id}
                        className={`absolute bg-white border-2 rounded-full flex items-center justify-center p-2 cursor-move hover:ring-2 hover:ring-primary transition-all ${
                          selectedBubbleId === bubble.id ? "border-primary ring-2 ring-primary" : "border-black"
                        } ${bubble.isDragging ? "opacity-70" : ""}`}
                        style={{
                          left: `${bubble.x}%`,
                          top: `${bubble.y}%`,
                          width: `${bubble.width}px`,
                          height: `${bubble.height}px`,
                          transform: "translate(-50%, -50%)",
                        }}
                        onMouseDown={(e) => handleBubbleMouseDown(e, panel.id, bubble.id)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPanelId(panel.id);
                          setSelectedBubbleId(bubble.id);
                        }}
                      >
                        <Grip className="absolute top-1 left-1 w-3 h-3 opacity-50" />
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
          <p className="text-xs text-muted-foreground mt-4">
            {language === "vi" 
              ? "💡 Mẹo: Kéo thả bong bóng thoại trực tiếp trên ảnh để di chuyển" 
              : "💡 Tip: Drag speech bubbles directly on the image to reposition"}
          </p>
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
                <div className="bg-primary/10 p-3 rounded-lg mb-4 border border-primary/20">
                  <p className="text-xs font-medium mb-2">
                    {language === "vi" ? "✨ Prompt AI đã tạo:" : "✨ AI Generated Prompt:"}
                  </p>
                  <p className="text-xs text-muted-foreground italic">
                    {language === "vi" 
                      ? "Bạn có thể chỉnh sửa prompt bên dưới để tùy chỉnh cảnh này" 
                      : "You can edit the prompt below to customize this scene"}
                  </p>
                </div>

                <div>
                  <Label>{language === "vi" ? "Prompt cho khung này" : "Prompt for This Panel"}</Label>
                  <Textarea
                    value={selectedPanel.prompt}
                    onChange={(e) => setPanels(prev => prev.map(p => 
                      p.id === selectedPanel.id ? { ...p, prompt: e.target.value } : p
                    ))}
                    placeholder={language === "vi" ? "Mô tả chi tiết cảnh, nhân vật, cảm xúc..." : "Describe scene, characters, emotions..."}
                    rows={4}
                    className="font-mono text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Button
                    onClick={() => generatePanelImage(selectedPanel.id)}
                    disabled={!selectedPanel.prompt || selectedPanel.isGenerating}
                    className="w-full"
                  >
                    <Wand2 className="w-4 h-4 mr-2" />
                    {selectedPanel.isGenerating 
                      ? (language === "vi" ? "Đang tạo ảnh..." : "Generating Image...") 
                      : selectedPanel.image 
                        ? (language === "vi" ? "Tạo lại ảnh khung này" : "Regenerate This Panel")
                        : (language === "vi" ? "Tạo ảnh khung này" : "Generate This Panel")}
                  </Button>
                  
                  <p className="text-xs text-muted-foreground text-center">
                    {language === "vi" 
                      ? "💡 Chỉnh sửa prompt trên và bấm nút này để tạo lại khung riêng lẻ" 
                      : "💡 Edit the prompt above and click to regenerate this panel"}
                  </p>
                </div>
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
                    <Card 
                      key={bubble.id} 
                      className={`p-3 transition-all ${
                        selectedBubbleId === bubble.id ? "ring-2 ring-primary" : ""
                      }`}
                      onClick={() => setSelectedBubbleId(bubble.id)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Label className="text-sm flex items-center gap-2">
                          <Grip className="w-4 h-4 text-muted-foreground" />
                          {language === "vi" ? "Lời thoại" : "Speech"} {idx + 1}
                        </Label>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeSpeechBubble(selectedPanel.id, bubble.id);
                          }}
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
                            value={Math.round(bubble.x)}
                            onChange={(e) => updateSpeechBubble(selectedPanel.id, bubble.id, { x: Number(e.target.value) })}
                            min={0}
                            max={100}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">{language === "vi" ? "Vị trí Y (%)" : "Position Y (%)"}</Label>
                          <Input
                            type="number"
                            value={Math.round(bubble.y)}
                            onChange={(e) => updateSpeechBubble(selectedPanel.id, bubble.id, { y: Number(e.target.value) })}
                            min={0}
                            max={100}
                          />
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        {language === "vi" ? "Kéo thả trực tiếp trên ảnh" : "Drag directly on image"}
                      </p>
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
