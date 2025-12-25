import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Upload, Download, Plus, Trash2, Wand2, Type, X, Grip, Sparkles, ChevronLeft, ChevronRight, Save, ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { ProcessingProgress } from "@/components/ProcessingProgress";
import { drawBubbleOnCanvas, renderMangaPageToCanvas, exportMultiPagePDF as exportPDF, exportMultiPageCBZ as exportCBZ, type BubbleType as BubbleTypeImport, type SpeechBubble as SpeechBubbleImport, type Panel as PanelImport } from "@/lib/mangaExportHelpers";
import { MangaSaveLoadDialog } from "@/components/MangaSaveLoadDialog";

type PanelLayout = "1panel" | "2vertical" | "2horizontal" | "3vertical" | "3horizontal" | "4grid" | "6grid" | "l-shape" | "circular-4" | "z-pattern";

type BubbleType = "speech" | "thought" | "scream" | "whisper" | "narration";
type MangaStylePreset = "standard" | "chibi" | "realistic" | "action-packed" | "shojo-sparkles";

interface MangaTemplate {
  id: string;
  name: string;
  nameVi: string;
  layout: PanelLayout;
  style: 'shonen' | 'shoujo' | 'webtoon' | 'seinen';
  description: string;
  descriptionVi: string;
  thumbnail: string;
}

interface StylePreset {
  id: MangaStylePreset;
  name: string;
  nameVi: string;
  description: string;
  descriptionVi: string;
  promptModifier: string;
  promptModifierVi: string;
  icon: string;
}

const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'standard',
    name: 'Standard Manga',
    nameVi: 'Manga Tiêu Chuẩn',
    description: 'Classic manga style with balanced proportions',
    descriptionVi: 'Phong cách manga cổ điển với tỷ lệ cân đối',
    promptModifier: 'Professional manga style with balanced proportions, clean line art, detailed backgrounds.',
    promptModifierVi: 'Phong cách manga chuyên nghiệp với tỷ lệ cân đối, nét vẽ sạch sẽ, nền chi tiết.',
    icon: '📖'
  },
  {
    id: 'chibi',
    name: 'Chibi/Cute',
    nameVi: 'Chibi/Dễ Thương',
    description: 'Super deformed style with large heads and cute features',
    descriptionVi: 'Phong cách biến dạng với đầu to và nét dễ thương',
    promptModifier: 'Chibi manga style with oversized heads (2-3 heads tall), large sparkling eyes, tiny bodies, cute rounded features, simplified details, kawaii aesthetic.',
    promptModifierVi: 'Phong cách manga chibi với đầu to (cao 2-3 đầu), mắt to long lanh, thân hình nhỏ, nét mặt tròn trịa dễ thương, chi tiết đơn giản, thẩm mỹ kawaii.',
    icon: '🎀'
  },
  {
    id: 'realistic',
    name: 'Realistic/Seinen',
    nameVi: 'Thực Tế/Seinen',
    description: 'Detailed realistic style for mature stories',
    descriptionVi: 'Phong cách thực tế chi tiết cho câu chuyện trưởng thành',
    promptModifier: 'Realistic manga/seinen style with detailed anatomy, realistic proportions (7-8 heads tall), intricate shading, photorealistic textures, mature art quality, fine line work.',
    promptModifierVi: 'Phong cách manga/seinen thực tế với cơ thể chi tiết, tỷ lệ thực tế (cao 7-8 đầu), bóng đổ phức tạp, kết cấu như ảnh thật, chất lượng nghệ thuật trưởng thành, nét vẽ tinh tế.',
    icon: '🎨'
  },
  {
    id: 'action-packed',
    name: 'Action/Dynamic',
    nameVi: 'Hành Động/Năng Động',
    description: 'High-energy style with speed lines and impact',
    descriptionVi: 'Phong cách năng lượng cao với đường tốc độ và hiệu ứng va chạm',
    promptModifier: 'Dynamic action manga style with dramatic speed lines, motion blur effects, powerful impact frames, intense expressions, explosive energy, exaggerated movements, bold inking.',
    promptModifierVi: 'Phong cách manga hành động năng động với đường tốc độ kịch tính, hiệu ứng mờ chuyển động, khung hình va chạm mạnh mẽ, biểu cảm dữ dội, năng lượng bùng nổ, chuyển động cường điệu, nét mực đậm.',
    icon: '⚡'
  },
  {
    id: 'shojo-sparkles',
    name: 'Shoujo/Romance',
    nameVi: 'Shoujo/Lãng Mạn',
    description: 'Romantic style with sparkles and flowers',
    descriptionVi: 'Phong cách lãng mạn với ánh sáng lấp lánh và hoa',
    promptModifier: 'Shoujo manga style with sparkling eyes, flowing hair, delicate features, abundant screen tone flowers, romantic atmosphere, soft shading, dreamy backgrounds with roses and sparkles.',
    promptModifierVi: 'Phong cách manga shoujo với đôi mắt lấp lánh, tóc bay, nét mặt tinh tế, nhiều hoa screen tone, không khí lãng mạn, bóng đổ mềm mại, nền mơ màng với hoa hồng và ánh sáng lấp lánh.',
    icon: '✨'
  }
];

const MANGA_TEMPLATES: MangaTemplate[] = [
  {
    id: 'shonen-action',
    name: 'Shonen Action',
    nameVi: 'Hành động Shonen',
    layout: '4grid',
    style: 'shonen',
    description: 'Classic 4-panel grid, perfect for action sequences',
    descriptionVi: 'Lưới 4 khung cổ điển, hoàn hảo cho cảnh hành động',
    thumbnail: '⚔️'
  },
  {
    id: 'shoujo-romance',
    name: 'Shoujo Romance',
    nameVi: 'Lãng mạn Shoujo',
    layout: 'l-shape',
    style: 'shoujo',
    description: 'L-shaped layout with emotional focus',
    descriptionVi: 'Bố cục chữ L tập trung cảm xúc',
    thumbnail: '💕'
  },
  {
    id: 'webtoon-vertical',
    name: 'Webtoon Vertical',
    nameVi: 'Webtoon dọc',
    layout: '3vertical',
    style: 'webtoon',
    description: 'Vertical scrolling format popular in webcomics',
    descriptionVi: 'Định dạng cuộn dọc phổ biến trong truyện web',
    thumbnail: '📱'
  },
  {
    id: 'seinen-dramatic',
    name: 'Seinen Dramatic',
    nameVi: 'Kịch tính Seinen',
    layout: 'z-pattern',
    style: 'seinen',
    description: 'Z-pattern for mature storytelling',
    descriptionVi: 'Mẫu Z cho câu chuyện trưởng thành',
    thumbnail: '🎭'
  },
  {
    id: 'classic-6panel',
    name: 'Classic 6-Panel',
    nameVi: 'Cổ điển 6 khung',
    layout: '6grid',
    style: 'shonen',
    description: 'Traditional manga page with 6 panels',
    descriptionVi: 'Trang manga truyền thống 6 khung',
    thumbnail: '📖'
  },
  {
    id: 'wide-cinema',
    name: 'Wide Cinematic',
    nameVi: 'Rộng điện ảnh',
    layout: '2horizontal',
    style: 'seinen',
    description: 'Wide panels for cinematic scenes',
    descriptionVi: 'Khung rộng cho cảnh điện ảnh',
    thumbnail: '🎬'
  }
];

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
  isResizing?: boolean;
  type: BubbleType;
}

// Bubble style configurations
const BUBBLE_STYLES: Record<BubbleType, {
  borderRadius: string;
  borderStyle: string;
  borderWidth: string;
  bgClass: string;
  textClass: string;
  tailClass?: string;
}> = {
  speech: {
    borderRadius: 'rounded-full',
    borderStyle: 'border-solid',
    borderWidth: 'border-2',
    bgClass: 'bg-white',
    textClass: 'text-black font-medium',
    tailClass: 'speech-tail',
  },
  thought: {
    borderRadius: 'rounded-full',
    borderStyle: 'border-dashed',
    borderWidth: 'border-2',
    bgClass: 'bg-white/90',
    textClass: 'text-gray-700 italic',
    tailClass: 'thought-tail',
  },
  scream: {
    borderRadius: 'rounded-none',
    borderStyle: 'border-solid',
    borderWidth: 'border-4',
    bgClass: 'bg-yellow-100',
    textClass: 'text-red-600 font-black uppercase',
  },
  whisper: {
    borderRadius: 'rounded-lg',
    borderStyle: 'border-dotted',
    borderWidth: 'border-2',
    bgClass: 'bg-gray-100/80',
    textClass: 'text-gray-500 text-[0.7em]',
  },
  narration: {
    borderRadius: 'rounded-sm',
    borderStyle: 'border-solid',
    borderWidth: 'border-2',
    bgClass: 'bg-amber-50',
    textClass: 'text-gray-800 font-serif',
  },
};

const BUBBLE_TYPES: Array<{ type: BubbleType; name: string; nameVi: string; icon: string }> = [
  { type: 'speech', name: 'Speech', nameVi: 'Lời nói', icon: '💬' },
  { type: 'thought', name: 'Thought', nameVi: 'Suy nghĩ', icon: '💭' },
  { type: 'scream', name: 'Scream/Shout', nameVi: 'Hét/La', icon: '💢' },
  { type: 'whisper', name: 'Whisper', nameVi: 'Thì thầm', icon: '🤫' },
  { type: 'narration', name: 'Narration', nameVi: 'Tường thuật', icon: '📝' }
];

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
  const [resizingBubble, setResizingBubble] = useState<{ panelId: string; bubbleId: string; startX: number; startY: number; startWidth: number; startHeight: number; corner: 'se' | 'sw' | 'ne' | 'nw' } | null>(null);
  
  // AI Story Mode states
  const [storyPrompt, setStoryPrompt] = useState('');
  const [characterRefs, setCharacterRefs] = useState<string[]>([]);
  const [characters, setCharacters] = useState<Array<{
    id: string;
    name: string;
    physicalTraits: string;
    outfit: string;
    personality: string;
    referenceImageUrl?: string;
    isGeneratingRef?: boolean;
    isSaved?: boolean;
  }>>([]);
  const [savedCharacters, setSavedCharacters] = useState<Array<{
    id: string;
    name: string;
    description: string;
    referenceImageUrl?: string;
    traits: any;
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
  const [generationMode, setGenerationMode] = useState<'whole-page' | 'individual-panels'>('whole-page');
  const [wholePageImage, setWholePageImage] = useState<string | null>(null);
  const [showLayoutPreview, setShowLayoutPreview] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<MangaTemplate | null>(null);
  const [authorSignature, setAuthorSignature] = useState('');
  const [showSignature, setShowSignature] = useState(false);
  const [stylePreset, setStylePreset] = useState<MangaStylePreset>('standard');
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [nextPageSuggestions, setNextPageSuggestions] = useState<string[]>([]);
  const [selectedSuggestion, setSelectedSuggestion] = useState<string | null>(null);

  // Load saved manga from localStorage on mount
  useEffect(() => {
    try {
      const savedManga = localStorage.getItem('manga-work-in-progress');
      if (savedManga) {
        const data = JSON.parse(savedManga);
        if (data.storyPages && data.storyPages.length > 0) {
          setStoryPages(data.storyPages);
          setCurrentPage(data.currentPage || 1);
          setStoryPrompt(data.storyPrompt || '');
          setCharacters(data.characters || []);
          setLayout(data.layout || '4grid');
          setStylePreset(data.stylePreset || 'standard');
          setColorMode(data.colorMode || 'blackAndWhite');
          setStoryContext(data.storyContext || '');
          setAuthorSignature(data.authorSignature || '');
          setShowSignature(data.showSignature || false);
          
          // Load the current page's panels
          const currentPageData = data.storyPages[data.currentPage - 1];
          if (currentPageData) {
            setPanels(currentPageData.panels || []);
            setWholePageImage(currentPageData.wholePageImage || null);
            setNextPageSuggestions(currentPageData.nextPageSuggestions || []);
          }
          
          toast.success(language === 'vi' ? 'Đã tải manga đã lưu' : 'Loaded saved manga');
        }
      }
    } catch (error) {
      console.error('Error loading saved manga:', error);
    }
  }, [language]);

  // Save manga to localStorage whenever key data changes
  useEffect(() => {
    if (storyPages.length > 0) {
      try {
        const dataToSave = {
          storyPages,
          currentPage,
          storyPrompt,
          characters,
          layout,
          stylePreset,
          colorMode,
          storyContext,
          authorSignature,
          showSignature,
          lastSaved: new Date().toISOString()
        };
        localStorage.setItem('manga-work-in-progress', JSON.stringify(dataToSave));
      } catch (error) {
        console.error('Error saving manga:', error);
      }
    }
  }, [storyPages, currentPage, storyPrompt, characters, layout, stylePreset, colorMode, storyContext, authorSignature, showSignature]);
  const [wholePagePromptUsed, setWholePagePromptUsed] = useState<string | null>(null);
  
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
    setSelectedTemplate(null); // Clear template selection when manually changing layout
  };

  const applyTemplate = (template: MangaTemplate) => {
    setSelectedTemplate(template);
    setLayout(template.layout);
    initializePanels(template.layout);
    setShowLayoutPreview(false);
    
    toast.success(
      language === "vi" 
        ? `Đã áp dụng template: ${template.nameVi}` 
        : `Applied template: ${template.name}`
    );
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

  const addSpeechBubble = (panelId: string, bubbleType: BubbleType = 'speech') => {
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
              type: bubbleType,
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
    // Handle resize
    if (resizingBubble) {
      const panelElement = panelRefs.current[resizingBubble.panelId];
      if (!panelElement) return;

      const rect = panelElement.getBoundingClientRect();
      const deltaX = e.clientX - resizingBubble.startX;
      const deltaY = e.clientY - resizingBubble.startY;

      setPanels(prev => prev.map(p => {
        if (p.id === resizingBubble.panelId) {
          return {
            ...p,
            speechBubbles: p.speechBubbles.map(b => {
              if (b.id === resizingBubble.bubbleId) {
                let newWidth = resizingBubble.startWidth;
                let newHeight = resizingBubble.startHeight;

                // Adjust based on which corner is being dragged
                if (resizingBubble.corner === 'se') {
                  newWidth = Math.max(80, resizingBubble.startWidth + deltaX);
                  newHeight = Math.max(40, resizingBubble.startHeight + deltaY);
                } else if (resizingBubble.corner === 'sw') {
                  newWidth = Math.max(80, resizingBubble.startWidth - deltaX);
                  newHeight = Math.max(40, resizingBubble.startHeight + deltaY);
                } else if (resizingBubble.corner === 'ne') {
                  newWidth = Math.max(80, resizingBubble.startWidth + deltaX);
                  newHeight = Math.max(40, resizingBubble.startHeight - deltaY);
                } else if (resizingBubble.corner === 'nw') {
                  newWidth = Math.max(80, resizingBubble.startWidth - deltaX);
                  newHeight = Math.max(40, resizingBubble.startHeight - deltaY);
                }

                return { ...b, width: newWidth, height: newHeight, isResizing: true };
              }
              return b;
            })
          };
        }
        return p;
      }));
      return;
    }

    // Handle drag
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
    if (draggedBubble || resizingBubble) {
      setPanels(prev => prev.map(p => ({
        ...p,
        speechBubbles: p.speechBubbles.map(b => ({ ...b, isDragging: false, isResizing: false }))
      })));
    }
    setDraggedBubble(null);
    setResizingBubble(null);
  };

  const handleResizeStart = (e: React.MouseEvent, panelId: string, bubbleId: string, corner: 'se' | 'sw' | 'ne' | 'nw') => {
    e.stopPropagation();
    e.preventDefault();
    const bubble = panels.find(p => p.id === panelId)?.speechBubbles.find(b => b.id === bubbleId);
    if (!bubble) return;

    setResizingBubble({
      panelId,
      bubbleId,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: bubble.width,
      startHeight: bubble.height,
      corner,
    });
    setSelectedBubbleId(bubbleId);
  };

  // Validation: Check if all panels have dialogue
  const validatePanelsHaveDialogue = (): boolean => {
    const panelsWithoutDialogue = panels.filter(
      panel => !panel.speechBubbles || panel.speechBubbles.length === 0
    );

    if (panelsWithoutDialogue.length > 0) {
      const panelIndices = panelsWithoutDialogue.map(p => 
        panels.indexOf(p) + 1
      ).join(', ');
      
      toast.error(
        language === "vi"
          ? `❌ Lỗi: Khung ${panelIndices} thiếu lời thoại. Mỗi khung bắt buộc phải có ít nhất 1 lời thoại để tạo ảnh.`
          : `❌ Error: Panel ${panelIndices} missing dialogue. Each panel must have at least 1 dialogue to generate image.`,
        { duration: 6000 }
      );
      return false;
    }

    // Check for empty dialogue text
    const panelsWithEmptyDialogue = panels.filter(panel =>
      panel.speechBubbles.some(bubble => !bubble.text || bubble.text.trim().length === 0)
    );

    if (panelsWithEmptyDialogue.length > 0) {
      const panelIndices = panelsWithEmptyDialogue.map(p =>
        panels.indexOf(p) + 1
      ).join(', ');

      toast.error(
        language === "vi"
          ? `❌ Lỗi: Khung ${panelIndices} có lời thoại rỗng. Vui lòng nhập nội dung lời thoại.`
          : `❌ Error: Panel ${panelIndices} has empty dialogue. Please enter dialogue text.`,
        { duration: 6000 }
      );
      return false;
    }

    return true;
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

  // Generate character reference image using AI
  const generateCharacterReference = async (charId: string) => {
    const char = characters.find(c => c.id === charId);
    if (!char) return;

    if (!char.name.trim() || (!char.physicalTraits.trim() && !char.outfit.trim())) {
      toast.error(language === 'vi' 
        ? 'Vui lòng nhập tên và ít nhất đặc điểm ngoại hình hoặc trang phục' 
        : 'Please enter name and at least physical traits or outfit');
      return;
    }

    // Set generating state for this character
    setCharacters(prev => prev.map(c => 
      c.id === charId ? { ...c, isGeneratingRef: true } : c
    ));

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const { data, error } = await supabase.functions.invoke('generate-character-reference', {
        body: {
          name: char.name,
          physicalTraits: char.physicalTraits,
          outfit: char.outfit,
          personality: char.personality,
          artStyle: stylePreset === 'chibi' ? 'chibi' : stylePreset === 'realistic' ? 'realistic' : 'manga',
          language
        }
      });

      if (error) throw error;

      if (data.imageUrl) {
        setCharacters(prev => prev.map(c => 
          c.id === charId ? { ...c, referenceImageUrl: data.imageUrl, isGeneratingRef: false } : c
        ));
        toast.success(language === 'vi' 
          ? `Đã tạo ảnh tham chiếu cho ${char.name}!` 
          : `Generated reference for ${char.name}!`);
      }
    } catch (error: any) {
      console.error('Error generating character reference:', error);
      toast.error(error.message || (language === 'vi' ? 'Lỗi tạo ảnh' : 'Generation error'));
    } finally {
      setCharacters(prev => prev.map(c => 
        c.id === charId ? { ...c, isGeneratingRef: false } : c
      ));
    }
  };

  // Save character to database
  const saveCharacterToDatabase = async (charId: string) => {
    const char = characters.find(c => c.id === charId);
    if (!char || !char.name.trim()) {
      toast.error(language === 'vi' ? 'Vui lòng nhập tên nhân vật' : 'Please enter character name');
      return;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const description = `Ngoại hình: ${char.physicalTraits}; Trang phục: ${char.outfit}`;
      
      const { data, error } = await supabase
        .from('saved_manga_characters')
        .upsert({
          user_id: session.user.id,
          name: char.name,
          description,
          reference_image_url: char.referenceImageUrl || null,
          traits: [{
            id: char.id,
            name: char.name,
            physicalTraits: char.physicalTraits,
            outfit: char.outfit,
            personality: char.personality
          }]
        }, { onConflict: 'id' })
        .select()
        .single();

      if (error) throw error;

      setCharacters(prev => prev.map(c => 
        c.id === charId ? { ...c, isSaved: true } : c
      ));
      
      // Refresh saved characters list
      loadSavedCharacters();
      
      toast.success(language === 'vi' 
        ? `Đã lưu nhân vật ${char.name}!` 
        : `Saved character ${char.name}!`);
    } catch (error: any) {
      console.error('Error saving character:', error);
      toast.error(error.message || (language === 'vi' ? 'Lỗi lưu nhân vật' : 'Save error'));
    }
  };

  // Load saved characters from database
  const loadSavedCharacters = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data, error } = await supabase
        .from('saved_manga_characters')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setSavedCharacters(data.map(d => ({
          id: d.id,
          name: d.name,
          description: d.description || '',
          referenceImageUrl: d.reference_image_url,
          traits: d.traits
        })));
      }
    } catch (error) {
      console.error('Error loading saved characters:', error);
    }
  };

  // Load a saved character into the editor
  const loadSavedCharacter = (savedChar: typeof savedCharacters[0]) => {
    const traits = Array.isArray(savedChar.traits) ? savedChar.traits[0] : savedChar.traits;
    const newChar = {
      id: Date.now().toString(),
      name: savedChar.name,
      physicalTraits: traits?.physicalTraits || '',
      outfit: traits?.outfit || '',
      personality: traits?.personality || '',
      referenceImageUrl: savedChar.referenceImageUrl,
      isSaved: true
    };
    setCharacters(prev => [...prev, newChar]);
    toast.success(language === 'vi' 
      ? `Đã tải nhân vật ${savedChar.name}` 
      : `Loaded character ${savedChar.name}`);
  };

  // Delete saved character from database
  const deleteSavedCharacter = async (charId: string) => {
    try {
      const { error } = await supabase
        .from('saved_manga_characters')
        .delete()
        .eq('id', charId);

      if (error) throw error;

      setSavedCharacters(prev => prev.filter(c => c.id !== charId));
      toast.success(language === 'vi' ? 'Đã xóa nhân vật' : 'Character deleted');
    } catch (error: any) {
      console.error('Error deleting character:', error);
      toast.error(error.message);
    }
  };

  // Load saved characters on mount
  useEffect(() => {
    loadSavedCharacters();
  }, []);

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
        `${char.name}: ${char.physicalTraits}. Outfit: ${char.outfit}. Personality: ${char.personality}${char.referenceImageUrl ? ` [HAS REFERENCE IMAGE]` : ''}`
      ).join('\n\n');

      // Collect character reference images for consistency
      const characterReferenceImages = characters
        .filter(char => char.referenceImageUrl)
        .map(char => ({
          name: char.name,
          imageUrl: char.referenceImageUrl,
          traits: `${char.physicalTraits}. Outfit: ${char.outfit}`
        }));

      // Get previous page image URL for character consistency
      const previousPageImageUrl = currentPage > 1 && storyPages[currentPage - 2]?.wholePageImage 
        ? storyPages[currentPage - 2].wholePageImage 
        : null;

      const { data, error } = await supabase.functions.invoke("generate-manga-story", {
        body: {
          storyPrompt,
          characterDescriptions,
          numberOfPanels,
          pageNumber: currentPage,
          previousContext: storyContext,
          previousPageImageUrl,
          characterReferenceImages: characterReferenceImages.length > 0 ? characterReferenceImages : undefined,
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

      // Update next page suggestions (3 options)
      if (data.nextPageSuggestions && Array.isArray(data.nextPageSuggestions)) {
        setNextPageSuggestions(data.nextPageSuggestions);
      } else if (data.nextPageSuggestion) {
        // Fallback for single suggestion
        setNextPageSuggestions([data.nextPageSuggestion]);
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
            type: 'speech' as BubbleType,
          })),
        isGenerating: false,
        gridArea: areas?.[i],
      }));

      setPanels(newPanels);
      setGenerationProgress(100);
      
      // ⚠️ Auto-check: Verify all panels have dialogue (should always pass due to edge function validation)
      const panelsWithoutDialogue = newPanels.filter(p => !p.speechBubbles || p.speechBubbles.length === 0);
      if (panelsWithoutDialogue.length > 0) {
        const panelIndices = panelsWithoutDialogue.map(p => newPanels.indexOf(p) + 1).join(', ');
        toast.warning(
          language === "vi"
            ? `⚠️ Cảnh báo: Khung ${panelIndices} thiếu lời thoại. Vui lòng thêm lời thoại phù hợp ngữ cảnh trước khi tạo ảnh.`
            : `⚠️ Warning: Panel ${panelIndices} missing dialogue. Please add contextually appropriate dialogue before generating images.`,
          { duration: 7000 }
        );
      } else {
        // Success message with dialogue context reminder
        toast.info(
          language === "vi"
            ? "💡 Mẹo: Kiểm tra và chỉnh sửa lời thoại để phù hợp với ngữ cảnh truyện trước khi tạo ảnh."
            : "💡 Tip: Review and edit dialogue for story context before generating images.",
          { duration: 5000 }
        );
      }
      
      // Save page to history
      setStoryPages(prev => {
        const newPages = [...prev];
        newPages[currentPage - 1] = {
          panels: newPanels,
          nextPageSuggestion: data.nextPageSuggestion,
          nextPageSuggestions: data.nextPageSuggestions || [],
          wholePageImage: null
        };
        return newPages;
      });

      // Reset retry count on success
      setRetryCount(0);

      toast.success(
        language === "vi" 
          ? `Đã tạo kịch bản trang ${currentPage}! Hãy chọn 1 trong 3 gợi ý bên dưới.` 
          : `Generated script for page ${currentPage}! Choose one of 3 suggestions below.`
      );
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

  const generateWholeMangaPage = async () => {
    if (panels.length === 0 || panels.every(p => !p.prompt)) {
      toast.error(language === "vi" ? "Vui lòng tạo kịch bản trước" : "Please generate script first");
      return;
    }

    // ⚠️ VALIDATION: Check all panels have dialogue
    if (!validatePanelsHaveDialogue()) {
      return;
    }

    const controller = new AbortController();
    setAbortController(controller);
    setIsGeneratingStory(true);
    setGenerationProgress(0);
    setGenerationStartTime(Date.now());
    
    const progressInterval = setInterval(() => {
      setGenerationProgress(prev => {
        if (prev >= 90) return prev;
        return prev + Math.random() * 10;
      });
    }, 1500);

    const timeoutId = setTimeout(() => {
      controller.abort();
      clearInterval(progressInterval);
      setIsGeneratingStory(false);
      toast.error(
        language === "vi" 
          ? "Quá thời gian chờ. Vui lòng thử lại." 
          : "Request timeout. Please try again."
      );
    }, 90000); // 90 seconds for whole page generation

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const layoutConfig = PANEL_LAYOUTS[layout];
      const layoutName = {
        '1panel': '1 panel',
        '2vertical': '2 vertical panels',
        '2horizontal': '2 horizontal panels',
        '3vertical': '3 vertical panels',
        '3horizontal': '3 horizontal panels',
        '4grid': '4 panels in 2x2 grid',
        '6grid': '6 panels in 2x3 grid',
        'l-shape': '3 panels in L-shape',
        'circular-4': '4 panels in circular reading order',
        'z-pattern': '3 panels in Z-pattern'
      }[layout] || `${layoutConfig.count} panels`;

      const characterDesc = characters.map(char => 
        `${char.name}: ${char.physicalTraits}, wearing ${char.outfit}`
      ).join('. ');
      
      const selectedPreset = STYLE_PRESETS.find(p => p.id === stylePreset);
      const styleModifier = language === 'vi' 
        ? selectedPreset?.promptModifierVi || '' 
        : selectedPreset?.promptModifier || '';
      
      const colorStyle = colorMode === 'blackAndWhite' 
        ? 'Black and white manga style with detailed ink work, cross-hatching, screentones, strong contrast, professional manga quality.' 
        : 'Full color manga/comic book art style with vibrant colors, professional coloring, cel-shading.';
      
      // Build comprehensive prompt for whole page
      const panelDescriptions = panels.map((panel, idx) => 
        `Panel ${idx + 1}: ${panel.prompt}${panel.speechBubbles.length > 0 ? ` Speech: "${panel.speechBubbles.map(b => b.text).join('", "')}"` : ''}`
      ).join('\n');

      const wholePagePrompt = language === 'vi'
        ? `Tạo một trang manga/truyện tranh hoàn chỉnh với bố cục ${layoutName}. ${colorStyle} ${styleModifier}

BỐ CỤC: ${layoutName}
${characterDesc ? `NHÂN VẬT: ${characterDesc}` : ''}

CHI TIẾT CÁC KHUNG:
${panelDescriptions}

YÊU CẦU QUAN TRỌNG:
- Đường viền khung rõ ràng phân chia từng cảnh
- Bố cục trang manga chuyên nghiệp
- Ngoại hình nhân vật nhất quán qua các khung
- Góc độ và phối cảnh năng động tạo sự thú vị
- Khu vực bong bóng thoại (hình oval trắng rỗng nơi sẽ thêm text sau)
- Luồng đọc đúng (trên xuống dưới, trái sang phải với hầu hết layout)
- Chi tiết nền phù hợp với từng cảnh
- Cảm xúc nhân vật rõ ràng phù hợp cảnh
${colorMode === 'blackAndWhite' ? '- Sử dụng screentone, hatching và kỹ thuật mực đặc trưng manga' : '- Sử dụng màu sắc rực rỡ với bóng và highlights phù hợp'}
${showSignature && authorSignature ? `\n- Thêm chữ ký tác giả cách điệu "${authorSignature}" ở góc dưới phải trang` : ''}`
        : `Create a complete manga/comic page with ${layoutName} layout. ${colorStyle} ${styleModifier}

LAYOUT: ${layoutName}
${characterDesc ? `CHARACTERS: ${characterDesc}` : ''}

PANEL DETAILS:
${panelDescriptions}

CRITICAL REQUIREMENTS:
- Clear panel borders separating each scene
- Professional manga page composition
- Consistent character appearance across all panels
- Dynamic angles and perspectives for visual interest
- Speech bubble placement areas (empty white ovals where text will be added later)
- Proper reading flow (top to bottom, left to right for most layouts)
- Background details appropriate to each scene
- Expressive character emotions matching the scene
${colorMode === 'blackAndWhite' ? '- Use screentones, hatching, and ink techniques typical of manga' : '- Use vibrant colors with proper shading and highlights'}
${showSignature && authorSignature ? `\n- Add stylized author signature "${authorSignature}" in bottom right corner` : ''}`;

      console.log('Generating whole manga page with prompt:', wholePagePrompt);

      const { data, error } = await supabase.functions.invoke("generate-style-preview", {
        body: {
          prompt: wholePagePrompt,
          width: layout === '2horizontal' || layout === '3horizontal' ? 1024 : 768,
          height: layout === '2vertical' || layout === '3vertical' ? 1024 : 768,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      clearTimeout(timeoutId);
      clearInterval(progressInterval);

      if (controller.signal.aborted) return;

      if (error || data?.error) {
        const errorMsg = data?.error || error?.message || "Generation failed";
        
        // Content policy errors are now handled by backend with automatic Grok fallback
        // Only handle rate limits, credits, and region errors
        
        if (errorMsg.includes("429") || errorMsg.includes("rate limit")) {
          throw new Error(
            language === "vi"
              ? "Quá nhiều yêu cầu. Vui lòng đợi 1-2 phút rồi thử lại."
              : "Too many requests. Please wait 1-2 minutes and try again."
          );
        }
        
        if (errorMsg.includes("402") || errorMsg.includes("credits")) {
          throw new Error(
            language === "vi"
              ? "Không đủ credits. Vui lòng nạp thêm credits để tiếp tục."
              : "Insufficient credits. Please add more credits to continue."
          );
        }
        
        if (errorMsg.toLowerCase().includes("not available in your") || 
            errorMsg.toLowerCase().includes("region")) {
          throw new Error(
            language === "vi" 
              ? "Tính năng tạo ảnh AI không khả dụng ở khu vực của bạn." 
              : "AI image generation is not available in your region."
          );
        }
        
        throw new Error(errorMsg);
      }

      const generatedImage = data?.imageUrl || data?.previewImage;

      if (generatedImage) {
        setWholePageImage(generatedImage);
        setWholePagePromptUsed(wholePagePrompt);
        setGenerationProgress(100);
        setRetryCount(0);
        
        // Show notification about sanitization if Grok was used
        if (data?.generatedByGrok) {
          toast.success(
            language === "vi"
              ? "✨ Ảnh được tạo bởi Grok AI với nội dung đã điều chỉnh để phù hợp chính sách."
              : "✨ Image generated by Grok AI with content adjusted for policy compliance.",
            { duration: 5000 }
          );
        } else if (data?.sanitizedByGrok) {
          toast.info(
            language === "vi"
              ? "✨ Nội dung đã được AI tự động điều chỉnh để phù hợp với chính sách. Kết quả tập trung vào nghệ thuật manga."
              : "✨ Content was automatically adjusted by AI to comply with policies. Result focuses on manga artistry.",
            { duration: 5000 }
          );
        } else if (data?.message) {
          toast.info(
            language === "vi"
              ? (data.modelUsed === 'google/gemini-2.5-flash-image-preview'
                  ? "Đang sử dụng model chất lượng tiêu chuẩn do hạn chế khu vực"
                  : "Đang sử dụng model Nano Banana 3 Pro chất lượng cao")
              : data.message,
            { duration: 3000 }
          );
        }
        
        toast.success(
          language === "vi" 
            ? "Đã tạo trang manga hoàn chỉnh!" 
            : "Manga page generated successfully!"
        );
      } else {
        throw new Error(
          language === "vi"
            ? "Không nhận được ảnh từ AI"
            : "No image returned from AI"
        );
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      clearInterval(progressInterval);
      
      if (controller.signal.aborted) return;
      
      console.error("Whole page generation error:", error);
      
      const shouldRetry = retryCount < 2 && !error.message?.includes("credits");
      
      toast.error(
        error.message || (language === "vi" ? "Không thể tạo trang manga" : "Failed to generate manga page"),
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
              setTimeout(() => generateWholeMangaPage(), 3000 * (retryCount + 1));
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

  const regenerateWholePageWithNewPrompt = async () => {
    if (!wholePagePromptUsed?.trim()) {
      toast.error(language === "vi" ? "Prompt không được để trống" : "Prompt cannot be empty");
      return;
    }

    const controller = new AbortController();
    setAbortController(controller);
    setIsGeneratingStory(true);
    setGenerationProgress(0);
    setGenerationStartTime(Date.now());
    
    const progressInterval = setInterval(() => {
      setGenerationProgress(prev => {
        if (prev >= 90) return prev;
        return prev + Math.random() * 10;
      });
    }, 1500);

    const timeoutId = setTimeout(() => {
      controller.abort();
      clearInterval(progressInterval);
      setIsGeneratingStory(false);
      toast.error(
        language === "vi" 
          ? "Quá thời gian chờ. Vui lòng thử lại." 
          : "Request timeout. Please try again."
      );
    }, 90000);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(language === "vi" ? "Vui lòng đăng nhập" : "Please sign in");
        return;
      }

      const { data, error } = await supabase.functions.invoke("generate-style-preview", {
        body: {
          prompt: wholePagePromptUsed,
          width: layout === '2horizontal' || layout === '3horizontal' ? 1024 : 768,
          height: layout === '2vertical' || layout === '3vertical' ? 1024 : 768,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      clearTimeout(timeoutId);
      clearInterval(progressInterval);

      if (controller.signal.aborted) return;

      if (error || data?.error) {
        const errorMsg = data?.error || error?.message || "Generation failed";
        
        if (errorMsg.includes("429") || errorMsg.includes("rate limit")) {
          throw new Error(
            language === "vi"
              ? "Quá nhiều yêu cầu. Vui lòng đợi 1-2 phút rồi thử lại."
              : "Too many requests. Please wait 1-2 minutes and try again."
          );
        }
        
        if (errorMsg.includes("402") || errorMsg.includes("credits")) {
          throw new Error(
            language === "vi"
              ? "Không đủ credits. Vui lòng nạp thêm credits để tiếp tục."
              : "Insufficient credits. Please add more credits to continue."
          );
        }
        
        throw new Error(errorMsg);
      }

      const generatedImage = data?.imageUrl || data?.previewImage;

      if (generatedImage) {
        setWholePageImage(generatedImage);
        setGenerationProgress(100);
        setRetryCount(0);
        
        if (data?.message) {
          toast.info(
            language === "vi"
              ? (data.modelUsed === 'google/gemini-2.5-flash-image-preview'
                  ? "Đang sử dụng model chất lượng tiêu chuẩn do hạn chế khu vực"
                  : "Đang sử dụng model Nano Banana 3 Pro chất lượng cao")
              : data.message,
            { duration: 3000 }
          );
        }
        
        toast.success(
          language === "vi" 
            ? "Đã tạo lại trang manga!" 
            : "Manga page regenerated successfully!"
        );
      } else {
        throw new Error(
          language === "vi"
            ? "Không nhận được ảnh từ AI"
            : "No image returned from AI"
        );
      }
    } catch (error: any) {
      clearTimeout(timeoutId);
      clearInterval(progressInterval);
      
      if (controller.signal.aborted) return;
      
      console.error("Regeneration error:", error);
      
      toast.error(
        error.message || (language === "vi" ? "Không thể tạo lại trang manga" : "Failed to regenerate manga page")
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

    // ⚠️ VALIDATION: Check all panels have dialogue
    if (!validatePanelsHaveDialogue()) {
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

    // ⚠️ VALIDATION: Check this specific panel has dialogue
    if (!panel.speechBubbles || panel.speechBubbles.length === 0) {
      const panelIndex = panels.indexOf(panel) + 1;
      toast.error(
        language === "vi"
          ? `❌ Khung ${panelIndex} thiếu lời thoại. Vui lòng thêm ít nhất 1 lời thoại trước khi tạo ảnh.`
          : `❌ Panel ${panelIndex} missing dialogue. Please add at least 1 dialogue before generating image.`,
        { duration: 5000 }
      );
      return;
    }

    // Check for empty dialogue text
    const hasEmptyDialogue = panel.speechBubbles.some(
      bubble => !bubble.text || bubble.text.trim().length === 0
    );
    if (hasEmptyDialogue) {
      const panelIndex = panels.indexOf(panel) + 1;
      toast.error(
        language === "vi"
          ? `❌ Khung ${panelIndex} có lời thoại rỗng. Vui lòng nhập nội dung lời thoại.`
          : `❌ Panel ${panelIndex} has empty dialogue. Please enter dialogue text.`,
        { duration: 5000 }
      );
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
      
      const selectedPreset = STYLE_PRESETS.find(p => p.id === stylePreset);
      const styleModifier = language === 'vi' 
        ? selectedPreset?.promptModifierVi || '' 
        : selectedPreset?.promptModifier || '';
      
      const panelColorStyle = colorMode === 'blackAndWhite' 
        ? (language === 'vi' 
            ? 'Phong cách manga đen trắng với nét mực chi tiết, cross-hatching, screentone, tương phản mạnh.' 
            : 'Black and white manga style with detailed ink work, cross-hatching, screentones, strong contrast.')
        : (language === 'vi'
            ? 'Phong cách manga/truyện tranh màu với màu sắc rực rỡ, tô màu chuyên nghiệp.'
            : 'Full color manga/comic book art style with vibrant colors, professional coloring.');
      
      const panelPromptText = language === 'vi'
        ? `${panelColorStyle} ${styleModifier} Chất lượng manga chuyên nghiệp, nét vẽ chi tiết, nhân vật biểu cảm. ${panel.prompt}. ${characterDesc ? `Nhân vật: ${characterDesc}` : ''}`
        : `${panelColorStyle} ${styleModifier} Professional manga quality, detailed line art, expressive characters. ${panel.prompt}. ${characterDesc ? `Characters: ${characterDesc}` : ''}`;
      
      const colorStyle = colorMode === 'blackAndWhite' 
        ? 'Black and white manga style with detailed ink work, cross-hatching, screentones, and strong contrast. No colors.' 
        : 'Full color manga/comic book art style with vibrant colors and professional coloring.';
      
      const mangaPrompt = `${colorStyle} Professional manga quality, detailed line art, expressive characters. ${panel.prompt}. ${characterDesc ? `Characters: ${characterDesc}` : ''}`;

      const { data, error } = await supabase.functions.invoke("generate-style-preview", {
        body: {
          prompt: panelPromptText,
          width: 512,
          height: 512,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error || data?.error) {
        const errorMsg = data?.error || error?.message || "Generation failed";
        
        // Content policy errors are now handled by backend with automatic Grok fallback
        // Only handle region errors and general failures
        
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
        // Show notification about sanitization if Grok was used
        if (data.generatedByGrok) {
          toast.success(
            language === "vi"
              ? "✨ Ảnh được tạo bởi Grok AI với nội dung đã điều chỉnh để phù hợp chính sách."
              : "✨ Image generated by Grok AI with content adjusted for policy compliance.",
            { duration: 5000 }
          );
        } else if (data.sanitizedByGrok) {
          toast.info(
            language === "vi"
              ? "✨ Nội dung đã được AI tự động điều chỉnh để phù hợp với chính sách. Kết quả tập trung vào nghệ thuật manga."
              : "✨ Content was automatically adjusted by AI to comply with policies. Result focuses on manga artistry.",
            { duration: 5000 }
          );
        } else if (data.message) {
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
    // If whole page mode and has whole page image, draw speech bubbles on it then download
    if (wholePageImage) {
      setIsExporting(true);
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error("Canvas not supported");

        // Load the whole page image
        const img = new Image();
        img.crossOrigin = 'anonymous';
        
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("Failed to load image"));
          img.src = wholePageImage;
        });

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        // Draw speech bubbles on the whole page image
        const layoutConfig = PANEL_LAYOUTS[layout];
        const cols = layoutConfig.cols || 1;
        const rows = layoutConfig.rows || 1;
        const panelWidth = canvas.width / cols;
        const panelHeight = canvas.height / rows;

        panels.forEach((panel, panelIdx) => {
          const colIdx = panelIdx % cols;
          const rowIdx = Math.floor(panelIdx / cols);
          const panelX = colIdx * panelWidth;
          const panelY = rowIdx * panelHeight;

          panel.speechBubbles.forEach(bubble => {
            const bubbleCenterX = panelX + (bubble.x / 100) * panelWidth;
            const bubbleCenterY = panelY + (bubble.y / 100) * panelHeight;
            // Scale bubble size relative to panel size
            const scaleX = panelWidth / 400; // Base panel preview width
            const scaleY = panelHeight / 400;
            const scale = Math.min(scaleX, scaleY);
            const bubbleW = bubble.width * scale;
            const bubbleH = bubble.height * scale;

            ctx.save();
            ctx.fillStyle = "white";
            ctx.strokeStyle = "black";
            ctx.lineWidth = Math.max(2, 2 * scale);

            // Draw bubble based on type
            switch (bubble.type) {
              case 'thought':
                // Cloud-like thought bubble
                ctx.beginPath();
                for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 6) {
                  const r = angle % (Math.PI / 3) === 0 ? bubbleW / 2.3 : bubbleW / 2.6;
                  ctx.arc(bubbleCenterX + r * Math.cos(angle) * 0.4, bubbleCenterY + r * Math.sin(angle) * 0.35, r / 3, 0, Math.PI * 2);
                }
                ctx.fill();
                ctx.stroke();
                // Small connecting circles
                const smallCircles = [
                  { x: bubbleCenterX - bubbleW / 3, y: bubbleCenterY + bubbleH / 2.5, r: 6 * scale },
                  { x: bubbleCenterX - bubbleW / 2.5, y: bubbleCenterY + bubbleH / 2, r: 4 * scale }
                ];
                smallCircles.forEach(circle => {
                  ctx.beginPath();
                  ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                });
                break;

              case 'scream':
                // Spiky jagged bubble
                ctx.beginPath();
                const spikes = 12;
                const outerRadius = Math.max(bubbleW, bubbleH) / 1.8;
                const innerRadius = Math.max(bubbleW, bubbleH) / 2.5;
                for (let i = 0; i < spikes * 2; i++) {
                  const angle = (i * Math.PI) / spikes;
                  const radius = i % 2 === 0 ? outerRadius : innerRadius;
                  const px = bubbleCenterX + radius * Math.cos(angle);
                  const py = bubbleCenterY + radius * Math.sin(angle);
                  if (i === 0) ctx.moveTo(px, py);
                  else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;

              case 'whisper':
                // Dashed ellipse bubble
                ctx.setLineDash([5 * scale, 3 * scale]);
                ctx.beginPath();
                ctx.ellipse(bubbleCenterX, bubbleCenterY, bubbleW / 2, bubbleH / 2, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.setLineDash([]);
                break;

              case 'narration':
                // Rectangular box
                ctx.beginPath();
                ctx.rect(bubbleCenterX - bubbleW / 2, bubbleCenterY - bubbleH / 2, bubbleW, bubbleH);
                ctx.fill();
                ctx.stroke();
                break;

              case 'speech':
              default:
                // Standard speech bubble with tail
                ctx.beginPath();
                ctx.ellipse(bubbleCenterX, bubbleCenterY, bubbleW / 2, bubbleH / 2, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                // Tail pointing down-left
                ctx.beginPath();
                ctx.moveTo(bubbleCenterX - bubbleW / 4, bubbleCenterY + bubbleH / 2.5);
                ctx.lineTo(bubbleCenterX - bubbleW / 2.5, bubbleCenterY + bubbleH / 1.5);
                ctx.lineTo(bubbleCenterX - bubbleW / 6, bubbleCenterY + bubbleH / 3);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;
            }

            // Draw text
            ctx.fillStyle = "black";
            const fontSize = Math.max(12, Math.round(14 * scale));
            ctx.font = bubble.type === 'scream' 
              ? `bold ${fontSize + 2}px Arial` 
              : bubble.type === 'whisper' 
                ? `italic ${fontSize - 2}px Arial` 
                : `bold ${fontSize}px Arial`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            const words = bubble.text.split(" ");
            let line = "";
            let lineY = bubbleCenterY - (fontSize * 0.5);
            const lineHeight = fontSize + 4;

            words.forEach((word, idx) => {
              const testLine = line + word + " ";
              const metrics = ctx.measureText(testLine);
              if (metrics.width > bubbleW - 20 && idx > 0) {
                ctx.fillText(line, bubbleCenterX, lineY);
                line = word + " ";
                lineY += lineHeight;
              } else {
                line = testLine;
              }
            });
            ctx.fillText(line, bubbleCenterX, lineY);
            ctx.restore();
          });
        });

        // Download the canvas with speech bubbles
        canvas.toBlob((blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `manga-page-${currentPage}-${Date.now()}.png`;
          a.click();
          URL.revokeObjectURL(url);
          toast.success(language === "vi" ? "Đã tải trang manga!" : "Manga page downloaded!");
        }, 'image/png');
      } catch (error: any) {
        console.error("Download error:", error);
        toast.error(error.message || (language === "vi" ? "Lỗi tải file" : "Download failed"));
      } finally {
        setIsExporting(false);
      }
      return;
    }

    // Individual panels mode - composite export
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
          const bubbleCenterX = x + (bubble.x / 100) * panelWidth;
          const bubbleCenterY = y + (bubble.y / 100) * panelHeight;
          const bubbleW = bubble.width;
          const bubbleH = bubble.height;
          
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
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="text-xl font-bold text-foreground">
              {language === "vi" ? "AI Tạo Truyện Manga" : "AI Manga Story Creator"}
            </h2>
          </div>
          <MangaSaveLoadDialog
            currentStoryPrompt={storyPrompt}
            currentCharacters={characters}
            currentPanels={panels}
            artStyle={stylePreset}
            colorMode={colorMode}
            onLoadScript={(script) => {
              if (script.story_prompt) setStoryPrompt(script.story_prompt);
              if (script.art_style) setStylePreset(script.art_style as any);
              if (script.color_mode) setColorMode(script.color_mode as 'color' | 'blackAndWhite');
              if (script.panels_data && Array.isArray(script.panels_data)) {
                setPanels(script.panels_data);
              }
            }}
            onLoadCharacter={(character) => {
              setCharacters([...characters, character]);
            }}
            onLoadCharacters={(loadedCharacters) => {
              setCharacters(loadedCharacters);
            }}
          />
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
                  <div className="flex gap-2">
                    {savedCharacters.length > 0 && (
                      <Select onValueChange={(val) => {
                        const saved = savedCharacters.find(c => c.id === val);
                        if (saved) loadSavedCharacter(saved);
                      }}>
                        <SelectTrigger className="w-[160px] h-8">
                          <SelectValue placeholder={language === 'vi' ? 'Tải đã lưu...' : 'Load saved...'} />
                        </SelectTrigger>
                        <SelectContent>
                          {savedCharacters.map(sc => (
                            <SelectItem key={sc.id} value={sc.id}>
                              <div className="flex items-center gap-2">
                                {sc.referenceImageUrl && (
                                  <img src={sc.referenceImageUrl} className="w-5 h-5 rounded object-cover" alt="" />
                                )}
                                <span>{sc.name}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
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
                          <div className="flex items-center gap-2">
                            {char.referenceImageUrl && (
                              <img 
                                src={char.referenceImageUrl} 
                                alt={char.name} 
                                className="w-12 h-12 rounded-lg object-cover border-2 border-primary/30"
                              />
                            )}
                            <span className="font-semibold">
                              {char.name || (language === 'vi' ? `Nhân vật #${index + 1}` : `Character #${index + 1}`)}
                            </span>
                            {char.isSaved && (
                              <span className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 px-2 py-0.5 rounded">
                                {language === 'vi' ? 'Đã lưu' : 'Saved'}
                              </span>
                            )}
                          </div>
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

                        {/* Character Reference Image Section */}
                        <div className="pt-3 border-t border-dashed">
                          <Label className="text-sm font-semibold mb-2 block">
                            {language === 'vi' ? '🎨 Ảnh tham chiếu nhân vật' : '🎨 Character Reference Image'}
                          </Label>
                          
                          {char.referenceImageUrl ? (
                            <div className="flex gap-3 items-start">
                              <img 
                                src={char.referenceImageUrl} 
                                alt={char.name} 
                                className="w-24 h-32 rounded-lg object-cover border-2 border-primary/30 shadow-md"
                              />
                              <div className="flex flex-col gap-2 flex-1">
                                <p className="text-xs text-green-600 dark:text-green-400">
                                  ✅ {language === 'vi' ? 'Đã có ảnh tham chiếu' : 'Reference image ready'}
                                </p>
                                <Button
                                  onClick={() => generateCharacterReference(char.id)}
                                  disabled={char.isGeneratingRef}
                                  size="sm"
                                  variant="outline"
                                >
                                  {char.isGeneratingRef ? (
                                    <>
                                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                      {language === 'vi' ? 'Đang tạo...' : 'Generating...'}
                                    </>
                                  ) : (
                                    <>
                                      <ImageIcon className="w-4 h-4 mr-2" />
                                      {language === 'vi' ? 'Tạo lại ảnh' : 'Regenerate'}
                                    </>
                                  )}
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <Button
                              onClick={() => generateCharacterReference(char.id)}
                              disabled={char.isGeneratingRef || !char.name.trim() || (!char.physicalTraits.trim() && !char.outfit.trim())}
                              size="sm"
                              className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
                            >
                              {char.isGeneratingRef ? (
                                <>
                                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                  {language === 'vi' ? 'Đang tạo ảnh AI...' : 'Generating AI image...'}
                                </>
                              ) : (
                                <>
                                  <Wand2 className="w-4 h-4 mr-2" />
                                  {language === 'vi' ? '✨ Tạo ảnh tham chiếu bằng AI (1 credit)' : '✨ Generate AI Reference (1 credit)'}
                                </>
                              )}
                            </Button>
                          )}
                          
                          <p className="text-xs text-muted-foreground mt-2">
                            {language === 'vi' 
                              ? 'Ảnh tham chiếu sẽ được sử dụng để giữ nhất quán nhân vật qua các trang' 
                              : 'Reference image will be used to maintain character consistency across pages'}
                          </p>
                        </div>

                        {/* Save Character Button */}
                        <div className="pt-2">
                          <Button
                            onClick={() => saveCharacterToDatabase(char.id)}
                            disabled={!char.name.trim()}
                            size="sm"
                            variant="outline"
                            className="w-full"
                          >
                            <Save className="w-4 h-4 mr-2" />
                            {char.isSaved 
                              ? (language === 'vi' ? 'Cập nhật nhân vật đã lưu' : 'Update Saved Character')
                              : (language === 'vi' ? '💾 Lưu nhân vật để tái sử dụng' : '💾 Save Character for Reuse')
                            }
                          </Button>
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

          {/* Generation Mode Option */}
          <div className="bg-gradient-to-r from-primary/5 to-secondary/5 p-4 rounded-lg border border-primary/20">
            <Label className="text-foreground font-semibold">
              {language === "vi" ? "⚡ Chế độ tạo ảnh" : "⚡ Image Generation Mode"}
            </Label>
            <div className="flex flex-col gap-3 mt-2">
              <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border-2 transition-all hover:bg-muted/50"
                style={{
                  borderColor: generationMode === 'whole-page' ? 'hsl(var(--primary))' : 'transparent',
                  backgroundColor: generationMode === 'whole-page' ? 'hsl(var(--primary) / 0.1)' : 'transparent'
                }}>
                <input
                  type="radio"
                  name="generationMode"
                  value="whole-page"
                  checked={generationMode === 'whole-page'}
                  onChange={(e) => setGenerationMode(e.target.value as 'whole-page' | 'individual-panels')}
                  className="w-4 h-4 accent-primary mt-0.5"
                />
                <div className="flex-1">
                  <span className="text-sm text-foreground font-semibold block">
                    {language === "vi" ? "🖼️ Trang hoàn chỉnh (Khuyên dùng)" : "🖼️ Whole Page (Recommended)"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {language === "vi" 
                      ? "Tạo 1 ảnh duy nhất cho cả trang. Tiết kiệm 70-90% tài nguyên. AI tự động chia khung." 
                      : "Generate single image for entire page. Save 70-90% resources. AI auto-divides panels."}
                  </span>
                </div>
              </label>
              
              <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg border-2 transition-all hover:bg-muted/50"
                style={{
                  borderColor: generationMode === 'individual-panels' ? 'hsl(var(--primary))' : 'transparent',
                  backgroundColor: generationMode === 'individual-panels' ? 'hsl(var(--primary) / 0.1)' : 'transparent'
                }}>
                <input
                  type="radio"
                  name="generationMode"
                  value="individual-panels"
                  checked={generationMode === 'individual-panels'}
                  onChange={(e) => setGenerationMode(e.target.value as 'whole-page' | 'individual-panels')}
                  className="w-4 h-4 accent-primary mt-0.5"
                />
                <div className="flex-1">
                  <span className="text-sm text-foreground font-semibold block">
                    {language === "vi" ? "📐 Từng khung riêng" : "📐 Individual Panels"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {language === "vi" 
                      ? "Tạo ảnh riêng cho mỗi khung. Linh hoạt chỉnh sửa nhưng tốn tài nguyên hơn." 
                      : "Generate separate image for each panel. More flexible but uses more resources."}
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Style Preset Library */}
          <div>
            <Label className="text-foreground font-semibold">
              {language === "vi" ? "🎨 Phong cách vẽ" : "🎨 Art Style"}
            </Label>
            <Select value={stylePreset} onValueChange={(value) => setStylePreset(value as MangaStylePreset)}>
              <SelectTrigger className="mt-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STYLE_PRESETS.map(preset => (
                  <SelectItem key={preset.id} value={preset.id}>
                    <div className="flex items-center gap-2">
                      <span>{preset.icon}</span>
                      <div>
                        <div className="font-semibold">{language === "vi" ? preset.nameVi : preset.name}</div>
                        <div className="text-xs text-muted-foreground">{language === "vi" ? preset.descriptionVi : preset.description}</div>
                      </div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              {language === "vi" 
                ? "Chọn phong cách vẽ cho manga của bạn" 
                : "Choose the art style for your manga"}
            </p>
          </div>

          {/* Author Signature Option */}
          <div className="bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
            <div className="flex items-center justify-between mb-3">
              <Label className="text-foreground font-semibold">
                {language === "vi" ? "✍️ Chữ ký tác giả" : "✍️ Author Signature"}
              </Label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSignature}
                  onChange={(e) => setShowSignature(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
                <span className="text-sm text-foreground">
                  {language === "vi" ? "Hiển thị" : "Show"}
                </span>
              </label>
            </div>
            <Input
              value={authorSignature}
              onChange={(e) => setAuthorSignature(e.target.value)}
              placeholder={language === "vi" ? "Tên tác giả của bạn..." : "Your author name..."}
              disabled={!showSignature}
              className="bg-background"
            />
            <p className="text-xs text-muted-foreground mt-2">
              {language === "vi" 
                ? "Chữ ký sẽ được thêm cách điệu ở góc dưới phải của trang manga" 
                : "Signature will be added in stylized form at bottom right of manga page"}
            </p>
          </div>

          {/* Template Library */}
          <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
            <div className="flex items-center justify-between mb-3">
              <Label className="text-foreground font-semibold">
                {language === "vi" ? "📚 Thư viện Template Manga" : "📚 Manga Template Library"}
              </Label>
              <Button
                onClick={() => setShowLayoutPreview(true)}
                size="sm"
                variant="outline"
              >
                {language === "vi" ? "Xem Templates" : "View Templates"}
              </Button>
            </div>
            {selectedTemplate && (
              <div className="flex items-center gap-2 p-2 bg-background rounded-md">
                <span className="text-2xl">{selectedTemplate.thumbnail}</span>
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {language === "vi" ? selectedTemplate.nameVi : selectedTemplate.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {language === "vi" ? selectedTemplate.descriptionVi : selectedTemplate.description}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedTemplate(null)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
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

                {/* Detailed Panel Script Display */}
                {panels.length > 0 && panels.some(p => p.prompt) && (
                  <Card className="p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-blue-200 dark:border-blue-800">
                    <h4 className="font-semibold flex items-center gap-2 text-blue-900 dark:text-blue-100 mb-3">
                      📄 {language === "vi" ? "Kịch bản chi tiết trang truyện" : "Detailed Page Script"}
                    </h4>
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {panels.map((panel, idx) => {
                        const hasDialogue = panel.speechBubbles && panel.speechBubbles.length > 0;
                        const hasEmptyDialogue = panel.speechBubbles?.some(b => !b.text || b.text.trim().length === 0);
                        const hasWarning = !hasDialogue || hasEmptyDialogue;
                        
                        return (
                        <div key={panel.id} className={`bg-white dark:bg-gray-900 p-3 rounded-lg border ${
                          hasWarning 
                            ? 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20' 
                            : 'border-blue-200 dark:border-blue-800'
                        }`}>
                          <div className="flex items-start gap-2">
                            <span className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                              hasWarning 
                                ? 'bg-red-500 text-white' 
                                : 'bg-primary text-primary-foreground'
                            }`}>
                              {hasWarning ? '⚠' : idx + 1}
                            </span>
                            <div className="flex-1">
                              <p className="text-sm font-medium text-muted-foreground mb-1">
                                {language === "vi" ? `Khung ${idx + 1}:` : `Panel ${idx + 1}:`}
                              </p>
                              <p className="text-sm text-foreground">{panel.prompt}</p>
                              {hasDialogue ? (
                                <div className="mt-2 pl-3 border-l-2 border-primary/30">
                                  <p className="text-xs font-medium text-primary mb-1">
                                    💬 {language === "vi" ? "Lời thoại:" : "Dialogue:"}
                                  </p>
                                  {panel.speechBubbles.map((bubble, bIdx) => (
                                    <p key={bIdx} className={`text-xs italic ${
                                      !bubble.text || bubble.text.trim().length === 0
                                        ? 'text-red-500 font-semibold'
                                        : 'text-muted-foreground'
                                    }`}>
                                       {!bubble.text || bubble.text.trim().length === 0 
                                        ? `⚠️ ${language === "vi" ? "[Lời thoại rỗng]" : "[Empty dialogue]"}`
                                        : `"${bubble.text}"`
                                      }
                                    </p>
                                  ))}
                                </div>
                              ) : (
                                <div className="mt-2 pl-3 border-l-2 border-red-500">
                                  <p className="text-xs font-semibold text-red-500">
                                    ❌ {language === "vi" ? "Thiếu lời thoại! Vui lòng thêm lời thoại phù hợp ngữ cảnh." : "Missing dialogue! Please add contextually appropriate dialogue."}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground mt-3 text-center">
                      {language === "vi"
                        ? "👆 Đây là kịch bản AI đã tạo. Bạn có thể chỉnh sửa từng prompt ở Panel Editor bên dưới."
                        : "👆 This is the AI-generated script. You can edit each prompt in Panel Editor below."}
                    </p>
                  </Card>
                )}

                {panels.length > 0 && panels.some(p => p.prompt) && (
                  <div className="bg-primary/10 p-3 rounded-lg border border-primary/20">
                    <p className="text-xs font-semibold mb-2">
                      {language === "vi" ? "✅ Kịch bản đã tạo!" : "✅ Script Generated!"}
                    </p>
                    <p className="text-xs text-muted-foreground mb-3">
                      {generationMode === 'whole-page'
                        ? (language === "vi" 
                            ? "Bấm nút dưới để tạo toàn bộ trang manga dưới dạng 1 ảnh hoàn chỉnh."
                            : "Click button below to generate entire manga page as a single complete image.")
                        : (language === "vi" 
                            ? "Xem và chỉnh sửa prompt của từng khung bên dưới, sau đó tạo ảnh cho tất cả khung hoặc từng khung riêng lẻ."
                            : "Review and edit prompts for each panel below, then generate images for all panels or individually.")}
                    </p>
                    <div className="flex gap-2">
                      {generationMode === 'whole-page' ? (
                        <Button 
                          onClick={generateWholeMangaPage}
                          disabled={panels.length === 0 || isGeneratingStory || panels.every(p => p.isGenerating)}
                          className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all"
                        >
                          <Wand2 className="w-4 h-4 mr-2" />
                          {language === "vi" ? "🎨 2. Tạo trang hoàn chỉnh (1 ảnh)" : "🎨 2. Generate Whole Page (1 image)"}
                        </Button>
                      ) : (
                        <Button 
                          onClick={generateAllPanelImages}
                          disabled={panels.length === 0 || isGeneratingStory || panels.every(p => p.isGenerating)}
                          className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-lg hover:shadow-xl transition-all"
                        >
                          <Wand2 className="w-4 h-4 mr-2" />
                          {language === "vi" ? "2. Tạo tất cả ảnh" : "2. Generate All Images"}
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Button 
                    onClick={exportComic} 
                    disabled={isExporting || (!wholePageImage && !panels.some(p => p.image))} 
                    className="w-full"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    {isExporting 
                      ? (language === "vi" ? "Đang xuất..." : "Exporting...") 
                      : (language === "vi" ? "3. Xuất trang hiện tại (PNG)" : "3. Export Current Page (PNG)")}
                  </Button>
                  
                  {storyPages.length > 1 && (
                    <div className="flex gap-2">
                      <Button 
                        onClick={async () => {
                          try {
                            await exportPDF(storyPages, PANEL_LAYOUTS[layout], showSignature, authorSignature);
                            toast.success(language === "vi" ? "Đã xuất PDF!" : "PDF exported!");
                          } catch (error: any) {
                            toast.error(error.message || (language === "vi" ? "Lỗi xuất PDF" : "PDF export failed"));
                          }
                        }} 
                        disabled={isExportingPDF}
                        variant="secondary"
                        className="flex-1"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        {isExportingPDF 
                          ? (language === "vi" ? "Đang xuất..." : "Exporting...") 
                          : (language === "vi" ? "📄 Xuất PDF" : "📄 Export PDF")}
                      </Button>
                      <Button 
                        onClick={async () => {
                          try {
                            await exportCBZ(storyPages, PANEL_LAYOUTS[layout]);
                            toast.success(language === "vi" ? "Đã xuất CBZ!" : "CBZ exported!");
                          } catch (error: any) {
                            toast.error(error.message || (language === "vi" ? "Lỗi xuất CBZ" : "CBZ export failed"));
                          }
                        }} 
                        disabled={isExportingPDF}
                        variant="secondary"
                        className="flex-1"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        {isExportingPDF 
                          ? (language === "vi" ? "Đang xuất..." : "Exporting...") 
                          : (language === "vi" ? "📦 Xuất CBZ" : "📦 Export CBZ")}
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Whole Page Result */}
              {wholePageImage && (
                <Card className="p-4 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 border-green-200 dark:border-green-800">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-green-900 dark:text-green-100">
                      {language === "vi" ? "✨ Trang manga hoàn chỉnh" : "✨ Complete Manga Page"}
                    </h4>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setWholePageImage(null);
                        setWholePagePromptUsed(null);
                      }}
                      className="h-8"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  {/* Image Preview with Speech Bubbles Overlay */}
                  <div className="relative rounded-lg overflow-hidden border-2 border-green-300 dark:border-green-700 mb-4">
                    <img 
                      src={wholePageImage} 
                      alt="Generated manga page" 
                      className="w-full h-auto"
                    />
                    {/* Overlay speech bubbles on whole page image */}
                    {panels.map((panel, panelIdx) => {
                      const layoutConfig = PANEL_LAYOUTS[layout];
                      const cols = layoutConfig.cols || 1;
                      const rows = layoutConfig.rows || 1;
                      
                      // Calculate panel position on the page
                      const colIdx = panelIdx % cols;
                      const rowIdx = Math.floor(panelIdx / cols);
                      const panelWidthPercent = 100 / cols;
                      const panelHeightPercent = 100 / rows;
                      
                      return panel.speechBubbles.map(bubble => {
                        const bubbleStyle = BUBBLE_STYLES[bubble.type];
                        // Calculate absolute position on the whole page
                        const absoluteX = colIdx * panelWidthPercent + (bubble.x / 100) * panelWidthPercent;
                        const absoluteY = rowIdx * panelHeightPercent + (bubble.y / 100) * panelHeightPercent;
                        
                        return (
                          <div
                            key={`${panel.id}-${bubble.id}`}
                            className={`absolute ${bubbleStyle.bgClass} ${bubbleStyle.borderWidth} ${bubbleStyle.borderStyle} ${bubbleStyle.borderRadius} flex items-center justify-center p-2 pointer-events-none z-10`}
                            style={{
                              left: `${absoluteX}%`,
                              top: `${absoluteY}%`,
                              width: `${bubble.width * 0.8}px`,
                              height: `${bubble.height * 0.8}px`,
                              transform: "translate(-50%, -50%)",
                              clipPath: bubble.type === 'scream' ? 'polygon(10% 0%, 90% 0%, 100% 25%, 100% 75%, 90% 100%, 10% 100%, 0% 75%, 0% 25%)' : undefined,
                            }}
                          >
                            <span className="absolute -top-2 -left-2 text-xs bg-background rounded-full w-5 h-5 flex items-center justify-center shadow-sm border">
                              {BUBBLE_TYPES.find(bt => bt.type === bubble.type)?.icon || '💬'}
                            </span>
                            <p className={`text-xs text-center line-clamp-3 ${bubbleStyle.textClass}`}>
                              {bubble.text || "..."}
                            </p>
                          </div>
                        );
                      });
                    })}
                  </div>

                  {/* Prompt Editor Section */}
                  <div className="bg-muted/50 p-4 rounded-lg mb-3">
                    <Label className="text-sm font-medium mb-2 block">
                      {language === "vi" 
                        ? "✨ Prompt đã sử dụng (Click để sửa và tạo lại)" 
                        : "✨ Used Prompt (Click to edit and regenerate)"}
                    </Label>
                    <Textarea
                      value={wholePagePromptUsed || ''}
                      onChange={(e) => setWholePagePromptUsed(e.target.value)}
                      rows={6}
                      className="mt-2 font-mono text-sm bg-background"
                      placeholder={language === "vi" 
                        ? "Sửa prompt này để tạo lại ảnh với nội dung khác..." 
                        : "Edit this prompt to regenerate with different content..."}
                    />
                    <Button
                      onClick={regenerateWholePageWithNewPrompt}
                      disabled={!wholePagePromptUsed || isGeneratingStory}
                      className="mt-3 w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700"
                    >
                      <Wand2 className="w-4 h-4 mr-2" />
                      {isGeneratingStory 
                        ? (language === "vi" ? "Đang tạo lại..." : "Regenerating...")
                        : (language === "vi" ? "🔄 Tạo lại trang với prompt mới" : "🔄 Regenerate with new prompt")}
                    </Button>
                    <p className="text-xs text-muted-foreground mt-2">
                      {language === "vi"
                        ? "💡 Mẹo: Sửa prompt trên để thay đổi chi tiết cảnh, góc nhìn, cảm xúc nhân vật, v.v."
                        : "💡 Tip: Edit the prompt above to change scene details, angles, character emotions, etc."}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      className="flex-1"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = wholePageImage;
                        link.download = `manga-page-${currentPage}.png`;
                        link.click();
                      }}
                    >
                      <Download className="w-4 h-4 mr-2" />
                      {language === "vi" ? "Tải xuống" : "Download"}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setWholePageImage(null);
                        setWholePagePromptUsed(null);
                        setGenerationMode('individual-panels');
                      }}
                    >
                      {language === "vi" ? "Tạo lại từng khung" : "Generate Individual Panels"}
                    </Button>
                  </div>
                </Card>
              )}

              {/* Next Page Suggestions - 3 Options */}
              {nextPageSuggestions.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    <p className="text-sm font-semibold">
                      {language === "vi" ? "💡 Chọn diễn biến trang tiếp theo:" : "💡 Choose Next Page Direction:"}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {nextPageSuggestions.map((suggestion, index) => (
                      <Card 
                        key={index}
                        className={`p-4 cursor-pointer transition-all hover:shadow-lg hover:border-primary ${
                          selectedSuggestion === suggestion 
                            ? 'border-primary border-2 bg-primary/5' 
                            : 'bg-gradient-to-br from-background to-muted/30'
                        }`}
                        onClick={() => {
                          setSelectedSuggestion(suggestion);
                          setStoryPrompt(suggestion);
                          toast.success(
                            language === "vi" 
                              ? `✅ Đã chọn gợi ý ${index + 1}` 
                              : `✅ Selected suggestion ${index + 1}`
                          );
                        }}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                            selectedSuggestion === suggestion 
                              ? 'bg-primary text-primary-foreground' 
                              : 'bg-primary/10 text-primary'
                          }`}>
                            {selectedSuggestion === suggestion ? '✓' : index + 1}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm text-foreground leading-relaxed">
                              {suggestion}
                            </p>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                  
                  {selectedSuggestion ? (
                    <Button
                      onClick={() => {
                        // Tạo trang mới với suggestion đã chọn
                        setCurrentPage(prev => prev + 1);
                        setNextPageSuggestions([]);
                        setSelectedSuggestion(null);
                        setWholePageImage(null);
                        setPanels([]);
                        // Gọi generateStoryPage với prompt đã chọn
                        setTimeout(() => {
                          generateStoryPage();
                        }, 100);
                      }}
                      className="w-full"
                      size="lg"
                      disabled={isGeneratingStory}
                    >
                      <Wand2 className="w-4 h-4 mr-2" />
                      {language === "vi" ? "🎬 Tạo prompt trang tiếp theo" : "🎬 Generate Next Page Prompt"}
                    </Button>
                  ) : (
                    <p className="text-xs text-muted-foreground text-center">
                      {language === "vi" 
                        ? "👆 Nhấp vào 1 trong 3 gợi ý để tiếp tục" 
                        : "👆 Click one of the 3 suggestions to continue"}
                    </p>
                  )}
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
            {panels.map((panel, idx) => {
              const hasDialogue = panel.speechBubbles && panel.speechBubbles.length > 0;
              const hasEmptyDialogue = panel.speechBubbles?.some(b => !b.text || b.text.trim().length === 0);
              const hasWarning = !hasDialogue || hasEmptyDialogue;
              
              return (
              <div
                key={panel.id}
                ref={el => panelRefs.current[panel.id] = el}
                className={`relative border-2 rounded-lg overflow-hidden cursor-pointer transition-all ${
                  hasWarning 
                    ? "border-red-500 dark:border-red-400" 
                    : selectedPanelId === panel.id 
                      ? "border-primary ring-2 ring-primary" 
                      : "border-border hover:border-primary/50"
                }`}
                style={{ 
                  aspectRatio: PANEL_LAYOUTS[layout].gridTemplate ? undefined : "1/1",
                  gridArea: panel.gridArea,
                }}
                onClick={() => setSelectedPanelId(panel.id)}
              >
                {/* Warning Badge for missing/empty dialogue */}
                {hasWarning && (
                  <div className="absolute top-2 left-2 z-10 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full shadow-lg flex items-center gap-1">
                    ⚠️ {language === "vi" ? "Thiếu lời thoại" : "Missing dialogue"}
                  </div>
                )}
                
                {panel.image ? (
                  <div className="relative w-full h-full">
                    <img src={panel.image} alt={`Panel ${idx + 1}`} className="w-full h-full object-cover" />
                    {panel.speechBubbles.map(bubble => {
                      const bubbleStyle = BUBBLE_STYLES[bubble.type];
                      return (
                        <div
                          key={bubble.id}
                          className={`absolute ${bubbleStyle.bgClass} ${bubbleStyle.borderWidth} ${bubbleStyle.borderStyle} ${bubbleStyle.borderRadius} flex items-center justify-center p-2 cursor-move hover:ring-2 hover:ring-primary transition-all select-none ${
                            selectedBubbleId === bubble.id ? "border-primary ring-2 ring-primary z-20" : "border-black z-10"
                          } ${bubble.isDragging ? "opacity-70 scale-105" : ""} ${bubble.isResizing ? "opacity-80" : ""}`}
                          style={{
                            left: `${bubble.x}%`,
                            top: `${bubble.y}%`,
                            width: `${bubble.width}px`,
                            height: `${bubble.height}px`,
                            transform: "translate(-50%, -50%)",
                            clipPath: bubble.type === 'scream' ? 'polygon(10% 0%, 90% 0%, 100% 25%, 100% 75%, 90% 100%, 10% 100%, 0% 75%, 0% 25%)' : undefined,
                          }}
                          onMouseDown={(e) => handleBubbleMouseDown(e, panel.id, bubble.id)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPanelId(panel.id);
                            setSelectedBubbleId(bubble.id);
                          }}
                        >
                          {/* Drag Handle */}
                          <Grip className="absolute top-1 left-1 w-3 h-3 opacity-50" />
                          
                          {/* Type Indicator */}
                          <span className="absolute -top-2 -left-2 text-xs bg-background rounded-full w-5 h-5 flex items-center justify-center shadow-sm border">
                            {BUBBLE_TYPES.find(bt => bt.type === bubble.type)?.icon || '💬'}
                          </span>
                          
                          {/* Text Content */}
                          <p className={`text-xs text-center line-clamp-3 ${bubbleStyle.textClass}`}>
                            {bubble.text || "..."}
                          </p>
                          
                          {/* Resize Handles - Only show when selected */}
                          {selectedBubbleId === bubble.id && (
                            <>
                              {/* SE Corner */}
                              <div
                                className="absolute -bottom-1 -right-1 w-4 h-4 bg-primary rounded-full cursor-se-resize flex items-center justify-center shadow-md hover:scale-125 transition-transform"
                                onMouseDown={(e) => handleResizeStart(e, panel.id, bubble.id, 'se')}
                              >
                                <div className="w-1.5 h-1.5 border-r-2 border-b-2 border-white" />
                              </div>
                              {/* SW Corner */}
                              <div
                                className="absolute -bottom-1 -left-1 w-4 h-4 bg-primary rounded-full cursor-sw-resize flex items-center justify-center shadow-md hover:scale-125 transition-transform"
                                onMouseDown={(e) => handleResizeStart(e, panel.id, bubble.id, 'sw')}
                              >
                                <div className="w-1.5 h-1.5 border-l-2 border-b-2 border-white" />
                              </div>
                              {/* NE Corner */}
                              <div
                                className="absolute -top-1 -right-1 w-4 h-4 bg-primary rounded-full cursor-ne-resize flex items-center justify-center shadow-md hover:scale-125 transition-transform"
                                onMouseDown={(e) => handleResizeStart(e, panel.id, bubble.id, 'ne')}
                              >
                                <div className="w-1.5 h-1.5 border-r-2 border-t-2 border-white" />
                              </div>
                              {/* NW Corner */}
                              <div
                                className="absolute -top-1 -left-1 w-4 h-4 bg-primary rounded-full cursor-nw-resize flex items-center justify-center shadow-md hover:scale-125 transition-transform"
                                onMouseDown={(e) => handleResizeStart(e, panel.id, bubble.id, 'nw')}
                              >
                                <div className="w-1.5 h-1.5 border-l-2 border-t-2 border-white" />
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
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
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            {language === "vi" 
              ? "💡 Mẹo: Kéo thả bong bóng thoại để di chuyển, kéo góc để thay đổi kích cỡ. Có 5 loại khung: 💬Lời nói 💭Suy nghĩ 💢Hét 🤫Thì thầm 📝Tường thuật" 
              : "💡 Tip: Drag bubbles to move, drag corners to resize. 5 types: 💬Speech 💭Thought 💢Scream 🤫Whisper 📝Narration"}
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
                <div>
                  <Label className="text-sm font-semibold mb-2 block">
                    {language === "vi" ? "Thêm ô thoại:" : "Add Bubble:"}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {BUBBLE_TYPES.map(bubbleType => (
                      <Button
                        key={bubbleType.type}
                        onClick={() => addSpeechBubble(selectedPanel.id, bubbleType.type)}
                        variant="outline"
                        size="sm"
                        className="justify-start"
                      >
                        <span className="mr-2">{bubbleType.icon}</span>
                        <span className="text-xs">{language === "vi" ? bubbleType.nameVi : bubbleType.name}</span>
                      </Button>
                    ))}
                  </div>
                </div>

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
                          <span>{BUBBLE_TYPES.find(bt => bt.type === bubble.type)?.icon || '💬'}</span>
                          <span>{language === "vi" ? (BUBBLE_TYPES.find(bt => bt.type === bubble.type)?.nameVi || "Lời thoại") : (BUBBLE_TYPES.find(bt => bt.type === bubble.type)?.name || "Speech")} {idx + 1}</span>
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
                      
                      {/* Bubble Type Selector */}
                      <div className="mb-2">
                        <Label className="text-xs mb-1 block">{language === "vi" ? "Loại khung thoại:" : "Bubble Type:"}</Label>
                        <div className="flex flex-wrap gap-1">
                          {BUBBLE_TYPES.map(bt => (
                            <Button
                              key={bt.type}
                              size="sm"
                              variant={bubble.type === bt.type ? "default" : "outline"}
                              className="h-7 px-2 text-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateSpeechBubble(selectedPanel.id, bubble.id, { type: bt.type });
                              }}
                            >
                              {bt.icon}
                            </Button>
                          ))}
                        </div>
                      </div>

                      <Textarea
                        value={bubble.text}
                        onChange={(e) => updateSpeechBubble(selectedPanel.id, bubble.id, { text: e.target.value })}
                        placeholder={language === "vi" ? "Nhập lời thoại..." : "Enter dialogue..."}
                        rows={2}
                        className="mb-2"
                      />
                      
                      {/* Position Controls */}
                      <div className="grid grid-cols-2 gap-2 mb-2">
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
                      
                      {/* Size Controls */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs">{language === "vi" ? "Rộng (px)" : "Width (px)"}</Label>
                          <Input
                            type="number"
                            value={Math.round(bubble.width)}
                            onChange={(e) => updateSpeechBubble(selectedPanel.id, bubble.id, { width: Math.max(80, Number(e.target.value)) })}
                            min={80}
                            max={400}
                          />
                        </div>
                        <div>
                          <Label className="text-xs">{language === "vi" ? "Cao (px)" : "Height (px)"}</Label>
                          <Input
                            type="number"
                            value={Math.round(bubble.height)}
                            onChange={(e) => updateSpeechBubble(selectedPanel.id, bubble.id, { height: Math.max(40, Number(e.target.value)) })}
                            min={40}
                            max={300}
                          />
                        </div>
                      </div>
                      
                      <p className="text-xs text-muted-foreground mt-2">
                        {language === "vi" 
                          ? "💡 Kéo thả để di chuyển, kéo góc để thay đổi kích cỡ" 
                          : "💡 Drag to move, drag corners to resize"}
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

      {/* Template Library Dialog */}
      <Dialog open={showLayoutPreview} onOpenChange={setShowLayoutPreview}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <div className="space-y-4">
            <div>
              <h3 className="text-xl font-bold">
                {language === "vi" ? "📚 Thư viện Template Manga" : "📚 Manga Template Library"}
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {language === "vi" 
                  ? "Chọn template phù hợp với phong cách truyện của bạn" 
                  : "Choose a template that fits your story style"}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {MANGA_TEMPLATES.map(template => (
                <Card 
                  key={template.id}
                  className={`p-4 cursor-pointer transition-all hover:shadow-lg ${
                    selectedTemplate?.id === template.id ? 'ring-2 ring-primary bg-primary/5' : ''
                  }`}
                  onClick={() => applyTemplate(template)}
                >
                  <div className="flex items-start gap-3">
                    <div className="text-4xl">{template.thumbnail}</div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-base">
                        {language === "vi" ? template.nameVi : template.name}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        {language === "vi" ? template.descriptionVi : template.description}
                      </p>
                      <div className="mt-3">
                        <div className="text-xs font-medium mb-2 text-muted-foreground">
                          {language === "vi" ? "Xem trước bố cục:" : "Layout Preview:"}
                        </div>
                        <div 
                          className="border border-border rounded p-2 bg-muted/30 h-32"
                          style={{
                            display: "grid",
                            gap: "4px",
                            ...(PANEL_LAYOUTS[template.layout].gridTemplate 
                              ? { gridTemplate: PANEL_LAYOUTS[template.layout].gridTemplate }
                              : {
                                  gridTemplateColumns: `repeat(${PANEL_LAYOUTS[template.layout].cols}, 1fr)`,
                                  gridTemplateRows: `repeat(${PANEL_LAYOUTS[template.layout].rows}, 1fr)`
                                })
                          }}
                        >
                          {Array.from({ length: PANEL_LAYOUTS[template.layout].count }).map((_, i) => (
                            <div 
                              key={i}
                              className="bg-background border border-border rounded flex items-center justify-center text-xs text-muted-foreground"
                              style={PANEL_LAYOUTS[template.layout].areas?.[i] ? {
                                gridArea: PANEL_LAYOUTS[template.layout].areas[i]
                              } : undefined}
                            >
                              {i + 1}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowLayoutPreview(false)}>
                {language === "vi" ? "Đóng" : "Close"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
