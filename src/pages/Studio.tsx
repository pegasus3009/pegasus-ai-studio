import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Upload,
  Download,
  Wand2,
  Sparkles,
  Copy,
  Heart,
  Trash2,
  Plus,
  Minus,
  X,
  History as HistoryIcon,
  Image as ImageIcon2,
  TrendingUp,
  FileText,
  Palette,
  Crop,
  BookOpen,
  MapPin,
  Share2,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { cropAndResizeImage, compressImage, autoResizeIfNeeded } from "@/lib/imageUtils";
import { ImageCompressionProgress } from "@/components/ImageCompressionProgress";
import { AddCustomStyleDialog } from "@/components/AddCustomStyleDialog";
import { ProcessingProgress } from "@/components/ProcessingProgress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { RestorationFeature } from "@/components/RestorationFeature";
import { useLanguage } from "@/contexts/LanguageContext";
import { CreativeStylesLibrary } from "@/components/CreativeStylesLibrary";
import { ImageComparisonSlider } from "@/components/ImageComparisonSlider";
import { StudioTab } from "./Studio-studio-tab";
import { useCredits } from "@/hooks/useCredits";
import { TextToImageTab } from "@/components/TextToImageTab";
import { PromptEnhancer } from "@/components/PromptEnhancer";
import { BackgroundRemoval } from "@/components/BackgroundRemoval";
import { ImageVariations } from "@/components/ImageVariations";
import { BatchProcessing } from "@/components/BatchProcessing";
import { SmartCropResize } from "@/components/SmartCropResize";
import { FaceEnhancement } from "@/components/FaceEnhancement";
import { ImageToPrompt } from "@/components/ImageToPrompt";
import { ArtStyleMixer } from "@/components/ArtStyleMixer";
import { CouplePhotoEditor } from "@/components/CouplePhotoEditor";
import { MangaComicCreator } from "@/components/MangaComicCreator";
import { CollectionGenerator } from "@/components/CollectionGenerator";
import { FunMapGenerator } from "@/components/FunMapGenerator";
import { FunMapHistory } from "@/components/FunMapHistory";
import { FunMapGuideLibrary } from "@/components/FunMapGuideLibrary";
import { showCreditErrorToast, isCreditRelatedError } from "@/lib/creditErrorHandler";
import { AdSidebar } from "@/components/ads";

export default function Studio() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get("tab");

  const handleTabChange = (value: string) => {
    setActiveTab(value as typeof activeTab);
    // Update URL without full navigation
    setSearchParams({ tab: value }, { replace: true });
  };

  const handleShareTab = () => {
    const url = `${window.location.origin}/studio?tab=${activeTab}`;
    navigator.clipboard.writeText(url);
    toast.success(language === 'vi' ? 'Đã sao chép link chia sẻ!' : 'Share link copied!');
  };

  const [activeTab, setActiveTab] = useState<
    "studio" | "restoration" | "id-photo" | "trends" | "generate" | "prompt-enhancer" | "bg-removal" | "variations" | "batch" | "smart-crop" | "face-enhance" | "image-to-prompt" | "style-mixer" | "couple-photo" | "manga-comic" | "collection" | "fun-map"
  >(() => {
    const savedTab = tabFromUrl || sessionStorage.getItem("studio_active_tab") || "studio";
    const validTabs = ["studio", "restoration", "id-photo", "trends", "generate", "prompt-enhancer", "bg-removal", "variations", "batch", "smart-crop", "face-enhance", "image-to-prompt", "style-mixer", "couple-photo", "manga-comic", "collection", "fun-map"];
    return validTabs.includes(savedTab) ? (savedTab as typeof activeTab) : "studio";
  });

  const credits = useCredits();

  // Persist active tab
  useEffect(() => {
    sessionStorage.setItem("studio_active_tab", activeTab);
  }, [activeTab]);
  const [selectedImage, setSelectedImage] = useState<string | null>(() => {
    return sessionStorage.getItem("studio_selected") || null;
  });
  const [processedImage, setProcessedImage] = useState<string | null>(() => {
    return sessionStorage.getItem("studio_processed") || null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [compressionProgress, setCompressionProgress] = useState(0);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressingFileName, setCompressingFileName] = useState("");
  const [isDetectingGender, setIsDetectingGender] = useState(false);
  const [customPrompt, setCustomPrompt] = useState(() => {
    return sessionStorage.getItem("studio_prompt") || "";
  });
  const [generatedPrompt, setGeneratedPrompt] = useState<string>("");
  const [enhanceOptions, setEnhanceOptions] = useState(() => {
    const saved = sessionStorage.getItem("studio_enhance_options");
    return saved
      ? JSON.parse(saved)
      : {
          preserveFace: false,
          addPerson: false,
        };
  });
  const [personImage, setPersonImage] = useState<string | null>(() => {
    return sessionStorage.getItem("studio_person") || null;
  });
  const [personPrompt, setPersonPrompt] = useState(() => {
    return sessionStorage.getItem("studio_person_prompt") || "";
  });

  // Style Mimic states
  const [baseImage, setBaseImage] = useState<string | null>(() => {
    return sessionStorage.getItem("studio_base") || null;
  });
  const [referenceImage, setReferenceImage] = useState<string | null>(() => {
    return sessionStorage.getItem("studio_reference") || null;
  });
  const [mimicResult, setMimicResult] = useState<string | null>(() => {
    return sessionStorage.getItem("studio_mimic_result") || null;
  });
  const [selectedStylePreset, setSelectedStylePreset] = useState<string | null>(null);
  const [mimicPrompt, setMimicPrompt] = useState(() => {
    return sessionStorage.getItem("studio_mimic_prompt") || "";
  });
  const [selectedStyles, setSelectedStyles] = useState<Array<{ id: string; name: string; weight: number }>>([]);
  const [customStylePresets, setCustomStylePresets] = useState<
    Array<{
      id: string;
      name: string;
      description: string;
      imageUrl: string;
    }>
  >([]);

  // Auto-analyze and quota dialog states
  const [autoAnalyzeOnUpload, setAutoAnalyzeOnUpload] = useState(() => {
    return localStorage.getItem("studio_auto_analyze") !== "false";
  });
  const [quotaDialogOpen, setQuotaDialogOpen] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  // Persist state to sessionStorage
  useEffect(() => {
    if (selectedImage) {
      try {
        sessionStorage.setItem("studio_selected", selectedImage);
      } catch (e) {
        console.warn("Could not save image to storage (quota exceeded)");
      }
    } else {
      sessionStorage.removeItem("studio_selected");
    }
  }, [selectedImage]);

  useEffect(() => {
    if (processedImage) {
      try {
        sessionStorage.setItem("studio_processed", processedImage);
      } catch (e) {
        console.warn("Could not save image to storage (quota exceeded)");
      }
    } else {
      sessionStorage.removeItem("studio_processed");
    }
  }, [processedImage]);

  useEffect(() => {
    sessionStorage.setItem("studio_prompt", customPrompt);
  }, [customPrompt]);

  useEffect(() => {
    sessionStorage.setItem("studio_enhance_options", JSON.stringify(enhanceOptions));
  }, [enhanceOptions]);

  useEffect(() => {
    if (personImage) {
      try {
        sessionStorage.setItem("studio_person", personImage);
      } catch (e) {
        console.warn("Could not save image to storage (quota exceeded)");
      }
    } else {
      sessionStorage.removeItem("studio_person");
    }
  }, [personImage]);

  useEffect(() => {
    sessionStorage.setItem("studio_person_prompt", personPrompt);
  }, [personPrompt]);

  useEffect(() => {
    if (baseImage) {
      try {
        sessionStorage.setItem("studio_base", baseImage);
      } catch (e) {
        console.warn("Could not save image to storage (quota exceeded)");
      }
    } else {
      sessionStorage.removeItem("studio_base");
    }
  }, [baseImage]);

  useEffect(() => {
    if (referenceImage) {
      try {
        sessionStorage.setItem("studio_reference", referenceImage);
      } catch (e) {
        console.warn("Could not save image to storage (quota exceeded)");
      }
    } else {
      sessionStorage.removeItem("studio_reference");
    }
  }, [referenceImage]);

  useEffect(() => {
    if (mimicResult) {
      try {
        sessionStorage.setItem("studio_mimic_result", mimicResult);
      } catch (e) {
        console.warn("Could not save image to storage (quota exceeded)");
      }
    } else {
      sessionStorage.removeItem("studio_mimic_result");
    }
  }, [mimicResult]);

  useEffect(() => {
    sessionStorage.setItem("studio_mimic_prompt", mimicPrompt);
  }, [mimicPrompt]);

  useEffect(() => {
    localStorage.setItem("studio_auto_analyze", String(autoAnalyzeOnUpload));
  }, [autoAnalyzeOnUpload]);

  // ID Photo states
  const [idPhotoImage, setIdPhotoImage] = useState<string | null>(null);
  const [idPhotoResult, setIdPhotoResult] = useState<string | null>(null);
  const [idPhotoGender, setIdPhotoGender] = useState<"male" | "female" | null>(null);
  const [suggestedGender, setSuggestedGender] = useState<"male" | "female" | null>(null);
  const [idPhotoAttire, setIdPhotoAttire] = useState<string>("vest-black-formal");
  const [idPhotoBackground, setIdPhotoBackground] = useState<"blue" | "white">("blue");
  const [idPhotoBrightness, setIdPhotoBrightness] = useState<number>(0);
  const [idPhotoContrast, setIdPhotoContrast] = useState<number>(0);
  const [idPhotoSkinTone, setIdPhotoSkinTone] = useState<number>(0);
  const [idPhotoSize, setIdPhotoSize] = useState<"3x4" | "4x6">("3x4");
  const [idPhotoHistory, setIdPhotoHistory] = useState<
    Array<{
      id: string;
      imageUrl: string;
      gender: "male" | "female";
      attire: string;
      background: "blue" | "white";
      timestamp: number;
    }>
  >([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const personInputRef = useRef<HTMLInputElement>(null);
  const baseImageRef = useRef<HTMLInputElement>(null);
  const referenceImageRef = useRef<HTMLInputElement>(null);
  const idPhotoInputRef = useRef<HTMLInputElement>(null);

  // Style presets library
  const stylePresets = [
    {
      id: "van-gogh",
      name: t('studio.style.van_gogh.name', 'Van Gogh'),
      description: t('studio.style.van_gogh.description', 'Starry night impressionist style'),
      imageUrl: "https://images.unsplash.com/photo-1578301978162-7aae4d755744?w=400&h=400&fit=crop",
    },
    {
      id: "anime",
      name: t('studio.style.anime.name', 'Anime'),
      description: t('studio.style.anime.description', 'Japanese anime art style'),
      imageUrl: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400&h=400&fit=crop",
    },
    {
      id: "watercolor",
      name: t('studio.style.watercolor.name', 'Watercolor'),
      description: t('studio.style.watercolor.description', 'Soft watercolor painting'),
      imageUrl: "https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=400&h=400&fit=crop",
    },
    {
      id: "oil-painting",
      name: t('studio.style.oil_painting.name', 'Oil Painting'),
      description: t('studio.style.oil_painting.description', 'Classic oil painting texture'),
      imageUrl: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=400&h=400&fit=crop",
    },
    {
      id: "sketch",
      name: t('studio.style.sketch.name', 'Pencil Sketch'),
      description: t('studio.style.sketch.description', 'Hand-drawn pencil sketch'),
      imageUrl: "https://images.unsplash.com/photo-1604871000636-074fa5117945?w=400&h=400&fit=crop",
    },
    {
      id: "pop-art",
      name: t('studio.style.pop_art.name', 'Pop Art'),
      description: t('studio.style.pop_art.description', 'Bold pop art style'),
      imageUrl: "https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=400&h=400&fit=crop",
    },
    {
      id: "cyberpunk",
      name: t('studio.style.cyberpunk.name', 'Cyberpunk'),
      description: t('studio.style.cyberpunk.description', 'Neon cyberpunk aesthetic'),
      imageUrl: "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&h=400&fit=crop",
    },
    {
      id: "vintage",
      name: t('studio.style.vintage.name', 'Vintage Film'),
      description: t('studio.style.vintage.description', 'Retro vintage photography'),
      imageUrl: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=400&h=400&fit=crop",
    },
  ];

  useEffect(() => {
    if (!user) {
      toast.error(t('studio.error.signin_required', 'Please sign in to use the AI Editor'));
      navigate("/auth");
    } else {
      loadCustomStyles();
    }
  }, [user, navigate]);

  const loadCustomStyles = async () => {
    try {
      const { data, error } = await supabase
        .from("custom_style_presets")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formattedStyles = (data || []).map((style: any) => ({
        id: `custom-${style.id}`,
        name: style.name,
        description: style.description || "",
        imageUrl: style.image_url,
      }));

      setCustomStylePresets(formattedStyles);
    } catch (error) {
      console.error("Error loading custom styles:", error);
    }
  };

  const handleDeleteCustomStyle = async (styleId: string) => {
    if (!confirm("Xóa phong cách này khỏi thư viện?")) return;

    try {
      // Extract the actual UUID from the custom-{uuid} format
      const actualId = styleId.replace("custom-", "");

      const { error } = await supabase.from("custom_style_presets").delete().eq("id", actualId);

      if (error) throw error;

      toast.success("Đã xóa phong cách!");
      loadCustomStyles();

      // Clear selection if this style was selected
      if (selectedStylePreset === styleId) {
        setSelectedStylePreset(null);
        setReferenceImage(null);
      }
    } catch (error: any) {
      console.error("Error deleting custom style:", error);
      toast.error(error.message || "Không thể xóa. Vui lòng thử lại.");
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }

      // Validate file size (10MB max)
      const maxSize = 10 * 1024 * 1024; // 10MB in bytes
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }

      const reader = new FileReader();
      reader.onload = async (event) => {
        const imageData = event.target?.result as string;
        setSelectedImage(imageData);
        setProcessedImage(null);

        // Auto-analyze if enabled
        if (!autoAnalyzeOnUpload) {
          toast.success("Ảnh đã được tải lên thành công!");
          return;
        }

        toast.success("Ảnh đã được tải lên! Đang phân tích...");
        setIsAnalyzingImage(true);

        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (!session) {
            toast.error("Vui lòng đăng nhập");
            setIsAnalyzingImage(false);
            return;
          }

          const { data, error } = await supabase.functions.invoke("process-image", {
            body: {
              imageUrl: imageData,
              operation: "analyze-style",
              language: language,
            },
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          });

          if (error || data?.error) {
            const errorMsg = data?.error || error?.message || t('studio.error.analysis_failed', 'Phân tích thất bại');
            if (isCreditRelatedError(errorMsg) || data?.code === 'AI_QUOTA_EXHAUSTED' || data?.code === 'AI_RATE_LIMIT') {
              showCreditErrorToast(errorMsg, language);
              setIsAnalyzingImage(false);
              return;
            }
            throw new Error(errorMsg);
          }

          if (data?.prompt) {
            setCustomPrompt(data.prompt);
            toast.success(t('studio.success.analysis_complete', 'Đã phân tích ảnh thành công! AI đã đề xuất cách tăng cường chất lượng.'));
          }
        } catch (error: any) {
          console.error("Analysis error:", error);
          const msg = error?.message || t('studio.error.cannot_analyze', 'Không thể phân tích ảnh');
          if (isCreditRelatedError(msg)) {
            showCreditErrorToast(msg, language);
          } else {
            toast.error(t('studio.error.analysis_failed_manual', '{msg}. Bạn vẫn có thể nhập mô tả thủ công.').replace('{msg}', msg));
          }
        } finally {
          setIsAnalyzingImage(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePersonImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setPersonImage(event.target?.result as string);
        toast.success(t('studio.success.person_uploaded', 'Ảnh nhân vật đã được tải lên!'));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBaseImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
      if (!validTypes.includes(file.type)) {
        toast.error(t('studio.error.invalid_format', 'Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.'));
        return;
      }
      try {
        const fileSizeMB = file.size / (1024 * 1024);
        if (fileSizeMB > 10) {
          setIsCompressing(true);
          setCompressingFileName(file.name);
          setCompressionProgress(0);
        }
        const imageData = await autoResizeIfNeeded(file, (progress) => {
          setCompressionProgress(progress);
        });
        setIsCompressing(false);
        setBaseImage(imageData);
        setMimicResult(null);
        toast.success(t('studio.success.base_uploaded', 'Ảnh gốc đã được tải lên!'));
      } catch (error) {
        setIsCompressing(false);
        toast.error(t('studio.error.cannot_process', 'Không thể xử lý ảnh. Vui lòng thử lại.'));
      }
    }
  };

  const handleReferenceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"];
      if (!validTypes.includes(file.type)) {
        toast.error(t('studio.error.invalid_format', 'Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.'));
        return;
      }
      try {
        const fileSizeMB = file.size / (1024 * 1024);
        if (fileSizeMB > 10) {
          setIsCompressing(true);
          setCompressingFileName(file.name);
          setCompressionProgress(0);
        }
        const imageData = await autoResizeIfNeeded(file, (progress) => {
          setCompressionProgress(progress);
        });
        setIsCompressing(false);
        setReferenceImage(imageData);
        setSelectedStylePreset(null);
        toast.success(t('studio.success.reference_uploaded', 'Ảnh tham chiếu đã được tải lên!'));
      } catch (error) {
        setIsCompressing(false);
        toast.error(t('studio.error.cannot_process', 'Không thể xử lý ảnh. Vui lòng thử lại.'));
      }
    }
  };

  const detectGender = async (imageUrl: string) => {
    setIsDetectingGender(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;

      const { data, error } = await supabase.functions.invoke("process-image", {
        body: {
          imageUrl: imageUrl,
          operation: "detect-gender",
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (!error && data?.gender) {
        setSuggestedGender(data.gender);
        setIdPhotoGender(data.gender);
        setIdPhotoAttire(data.gender === "male" ? "vest-black-formal" : "ao-dai-pink");
      }
    } catch (error) {
      console.error("Gender detection error:", error);
    } finally {
      setIsDetectingGender(false);
    }
  };

  const handleIdPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG hoặc WEBP.");
        return;
      }
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = async (event) => {
        const imageData = event.target?.result as string;
        setIdPhotoImage(imageData);
        setIdPhotoResult(null);
        setIdPhotoGender(null);
        setSuggestedGender(null);

        // Show analyzing message
        const analyzingMessage =
          language === "vi" ? "Vui lòng đợi hệ thống phân tích" : "Please wait while the system analyzes";
        toast.info(analyzingMessage);

        // Auto-detect gender
        await detectGender(imageData);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectStylePreset = (preset: (typeof stylePresets)[0]) => {
    setReferenceImage(preset.imageUrl);
    setSelectedStylePreset(preset.id);

    // Single selection mode - clear and add only this style
    setSelectedStyles([{ id: preset.id, name: preset.name, weight: 100 }]);
    toast.success(`Đã chọn phong cách ${preset.name}!`);
  };

  const handleToggleMultiStyle = (preset: (typeof stylePresets)[0]) => {
    const exists = selectedStyles.find((s) => s.id === preset.id);
    if (exists) {
      // Remove style
      const newStyles = selectedStyles.filter((s) => s.id !== preset.id);
      setSelectedStyles(newStyles);

      // Update reference image blend
      if (newStyles.length > 0) {
        const topStyle = stylePresets.find((p) => p.id === newStyles[0].id);
        if (topStyle) setReferenceImage(topStyle.imageUrl);
      } else {
        setReferenceImage(null);
        setSelectedStylePreset(null);
      }
    } else {
      // Add style with default weight
      const totalWeight = selectedStyles.reduce((sum, s) => sum + s.weight, 0);
      const newWeight = totalWeight > 0 ? Math.floor(100 / (selectedStyles.length + 1)) : 100;

      // Normalize existing weights
      const normalized = selectedStyles.map((s) => ({
        ...s,
        weight: Math.floor((s.weight / totalWeight) * (100 - newWeight)),
      }));

      setSelectedStyles([...normalized, { id: preset.id, name: preset.name, weight: newWeight }]);
      toast.success(`Đã thêm ${preset.name}!`);
    }
  };

  const handleUpdateStyleWeight = (styleId: string, newWeight: number) => {
    setSelectedStyles((prev) => prev.map((s) => (s.id === styleId ? { ...s, weight: newWeight } : s)));
  };

  const handleEnhance = async () => {
    if (!selectedImage) return;

    // Validate options
    if (enhanceOptions.addPerson && !personImage && !personPrompt) {
      toast.error("Vui lòng tải lên ảnh nhân vật hoặc nhập mô tả để thêm!");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    toast.info("AI đang xử lý ảnh của bạn...");

    try {
      // Compress image before sending to AI
      setProgress(10);
      const compressedImage = await compressImage(selectedImage, 2, 2048);
      const compressedPersonImage = personImage ? await compressImage(personImage, 1, 1024) : null;
      setProgress(20);

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to use AI enhancement");
        navigate("/auth");
        return;
      }

      setProgress(30);
      const { data, error } = await supabase.functions.invoke("process-image", {
        body: {
          imageUrl: compressedImage,
          operation: "enhance",
          prompt: customPrompt,
          options: {
            ...enhanceOptions,
            personImage: enhanceOptions.addPerson ? compressedPersonImage : null,
            personPrompt: enhanceOptions.addPerson ? personPrompt : null,
          },
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      setProgress(60);

      if (error) {
        console.error("Enhancement error:", error);
        throw error;
      }

      setProgress(90);

      if (data?.processedImageUrl) {
        setProgress(100);
        setProcessedImage(data.processedImageUrl);

        // Show success message with remaining quota for free users
        if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
          toast.success(`Nâng cấp ảnh thành công! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`);
        } else if (data.isPremium) {
          toast.success("Nâng cấp ảnh thành công! (Premium - Không giới hạn)");
        } else {
          toast.success("Nâng cấp ảnh thành công!");
        }
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      console.error("Enhancement error:", error);
      const errorMsg = error?.message || String(error);
      const lower = errorMsg.toLowerCase();
      if (lower.includes("quota") || lower.includes("hết quota")) {
        setQuotaDialogOpen(true);
      } else if (lower.includes("giới hạn") && lower.includes("ảnh/ngày")) {
        toast.error(errorMsg);
      } else if (lower.includes("rate limit")) {
        toast.error("AI usage limit reached. Please try again later.");
      } else if (lower.includes("credits")) {
        toast.error("AI credits depleted. Please add credits to continue.");
      } else {
        toast.error(errorMsg || "Enhancement failed. Please try again.");
      }
    } finally {
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleMimicStyle = async () => {
    if (!baseImage || !referenceImage) {
      toast.error("Vui lòng tải lên cả ảnh gốc và ảnh tham chiếu!");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    toast.info("AI đang remix phong cách...");

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + Math.random() * 15;
      });
    }, 500);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để sử dụng AI");
        navigate("/auth");
        return;
      }

      const { data, error } = await supabase.functions.invoke("process-image", {
        body: {
          imageUrl: baseImage,
          referenceImage: referenceImage,
          operation: "mimic-style",
          prompt: mimicPrompt,
          intensity: 100,
          blendStyles: selectedStyles.length > 1 ? selectedStyles : null,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) {
        console.error("Style mimic error:", error);
        throw error;
      }

      if (data?.processedImageUrl) {
        setProgress(100);
        setMimicResult(data.processedImageUrl);

        // Show success message with remaining quota for free users
        if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
          toast.success(`Remix phong cách thành công! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`);
        } else if (data.isPremium) {
          toast.success("Remix phong cách thành công! (Premium - Không giới hạn)");
        } else {
          toast.success("Remix phong cách thành công!");
        }
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error("Style mimic error:", error);
      const errorMsg = error?.message || String(error);
      if (errorMsg.includes("giới hạn") && errorMsg.includes("ảnh/ngày")) {
        toast.error(errorMsg);
      } else if (errorMsg.includes("Rate limit")) {
        toast.error("Đã vượt quá giới hạn AI. Vui lòng thử lại sau.");
      } else if (errorMsg.includes("credits")) {
        toast.error("Hết credit AI. Vui lòng nâng cấp gói Premium.");
      } else {
        toast.error(errorMsg || "Không thể remix phong cách. Vui lòng thử lại.");
      }
    } finally {
      clearInterval(progressInterval);
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleDownload = () => {
    const imageToDownload = processedImage || selectedImage;
    if (!imageToDownload) return;

    const link = document.createElement("a");
    link.href = imageToDownload;
    link.download = `edited-${Date.now()}.png`;
    link.click();
    toast.success("Image downloaded!");
  };

  const handleDownloadMimic = () => {
    if (!mimicResult) return;
    const link = document.createElement("a");
    link.href = mimicResult;
    link.download = `mimic-style-${Date.now()}.png`;
    link.click();
    toast.success("Ảnh đã được tải xuống!");
  };

  const handleCreateIdPhoto = async () => {
    if (!idPhotoImage) {
      toast.error("Vui lòng tải lên ảnh để tạo ảnh thẻ chuyên nghiệp!");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    toast.info("Đang tạo ảnh thẻ chuyên nghiệp...");

    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + Math.random() * 15;
      });
    }, 500);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để sử dụng AI");
        navigate("/auth");
        return;
      }

      const attireDescriptions: { [key: string]: string } = {
        "vest-black-formal":
          "formal black suit vest and jacket with white dress shirt and solid navy tie, professional business attire",
        "vest-navy-business":
          "navy blue suit vest and jacket with white dress shirt and striped tie, business professional",
        "vest-gray-executive":
          "charcoal gray suit vest and jacket with white dress shirt and elegant tie, executive style",
        "ao-dai-pink": "traditional Vietnamese pink áo dài with elegant collar and flowing design",
        "ao-dai-white": "traditional Vietnamese white áo dài with delicate embroidery",
        "ao-dai-blue": "traditional Vietnamese royal blue áo dài with elegant patterns",
        "female-vest-black": "formal black blazer vest with white blouse, professional business attire for women",
        "female-vest-navy": "navy blue blazer vest with white blouse, business professional for women",
        "female-vest-gray": "elegant gray blazer vest with white blouse, executive style for women",
        "shirt-white-classic": "crisp white dress shirt with classic collar, professional look",
        "shirt-white-modern": "modern white dress shirt with contemporary fit",
        "shirt-light-blue": "light blue dress shirt, professional business casual",
      };

      const prompt = `Create a professional passport-style ID photo (half-body portrait, bán thân): wearing ${attireDescriptions[idPhotoAttire]}, ${idPhotoBackground} solid background, professional studio lighting, straight-on centered composition, passport photo style with shoulders and upper torso visible, formal ID photograph`;

      const { data, error } = await supabase.functions.invoke("process-image", {
        body: {
          imageUrl: idPhotoImage,
          operation: "enhance",
          prompt: prompt,
          options: {
            preserveFace: true,
            idPhoto: true,
            backgroundColor: idPhotoBackground,
          },
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) {
        console.error("ID photo creation error:", error);
        throw error;
      }

      if (data?.processedImageUrl) {
        setProgress(100);
        setIdPhotoResult(data.processedImageUrl);

        // Save to history
        const historyItem = {
          id: Date.now().toString(),
          imageUrl: data.processedImageUrl,
          gender: idPhotoGender!,
          attire: idPhotoAttire,
          background: idPhotoBackground,
          timestamp: Date.now(),
        };
        setIdPhotoHistory((prev) => [historyItem, ...prev].slice(0, 10)); // Keep last 10

        toast.success("Ảnh thẻ đã được tạo thành công!");
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error("ID photo creation error:", error);
      if (error.message?.includes("Rate limit")) {
        toast.error("Đã vượt quá giới hạn AI. Vui lòng thử lại sau.");
      } else if (error.message?.includes("credits")) {
        toast.error("Hết credit AI. Vui lòng nâng cấp gói Premium.");
      } else {
        toast.error(error.message || "Không thể tạo ảnh thẻ. Vui lòng thử lại.");
      }
    } finally {
      clearInterval(progressInterval);
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleDownloadIdPhoto = async () => {
    if (!idPhotoResult) return;

    try {
      toast.info("Đang xử lý ảnh...");
      const processedImage = await cropAndResizeImage(
        idPhotoResult,
        idPhotoSize,
        idPhotoBrightness,
        idPhotoContrast,
        idPhotoSkinTone,
      );

      const link = document.createElement("a");
      link.href = processedImage;
      link.download = `id-photo-${idPhotoSize}-${Date.now()}.jpg`;
      link.click();
      toast.success("Ảnh thẻ đã được tải xuống!");
    } catch (error) {
      console.error("Error processing download:", error);
      toast.error("Không thể xử lý ảnh. Vui lòng thử lại.");
    }
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        <Header />
        <PageBreadcrumb />

        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl flex gap-6">
            {/* Main Content */}
            <div className="flex-1 min-w-0">
            <div className="mb-8 animate-slide-up flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h1 className="text-4xl font-bold mb-2">{t("editor.title")}</h1>
                <p className="text-muted-foreground">{t("editor.description")}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleShareTab}
                className="gap-2 self-start sm:self-center"
              >
                <Share2 className="w-4 h-4" />
                {language === 'vi' ? 'Chia sẻ tính năng' : 'Share Feature'}
              </Button>
            </div>

            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
              <div className="flex flex-col gap-4 mb-6">
                {/* Row 1: Main Features */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground px-2">
                    {language === "vi" ? "Chính" : "Main"}
                  </Label>
                  <TabsList className="grid grid-cols-2 sm:grid-cols-5 w-full p-1 h-auto gap-2 bg-muted/50 backdrop-blur-sm">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="studio"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-remix))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-remix))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-remix))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">{t("editor.tab.studio")}</span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">Create beautiful portraits from face photos with AI Studio</p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="restoration"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-restoration))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-restoration))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-restoration))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <HistoryIcon className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">{t("editor.tab.restoration")}</span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">Restore and refresh old, damaged, blurred photos with AI technology</p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="id-photo"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-id-photo))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-id-photo))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-id-photo))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <ImageIcon2 className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">{t("editor.tab.id_photo")}</span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">Create professional ID photos with custom background</p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="generate"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-generate))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-generate))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-generate))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Wand2 className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Tạo ảnh AI" : "AI Generate"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Tạo ảnh mới từ mô tả văn bản với AI"
                            : "Generate new images from text descriptions with AI"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="couple-photo"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-couple))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-couple))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-couple))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Heart className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Ảnh Đôi" : "Couple Photo"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Tạo ảnh đôi với phong cách đặc biệt"
                            : "Create couple photos with special styles"}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TabsList>
                </div>

                {/* Row 2: Collection, Trends & Batch */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground px-2">
                    {language === "vi" ? "Bộ sưu tập & Xu hướng" : "Collection & Trends"}
                  </Label>
                  <TabsList className="grid grid-cols-2 sm:grid-cols-3 w-full p-1 h-auto gap-2 bg-muted/50 backdrop-blur-sm">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="collection"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-collection))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-collection))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-collection))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <BookOpen className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Bộ sưu tập ảnh" : "Image Collection"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Tạo nhiều biến thể ảnh từ một chủ đề với AI gợi ý"
                            : "Generate multiple image variations from one theme with AI suggestions"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          onClick={() => navigate("/trends")}
                          variant="ghost"
                          className="relative flex items-center justify-center gap-1.5 sm:gap-2 hover:bg-[hsl(var(--feature-trends))]/10 px-2 sm:px-3 rounded-lg transition-all duration-300 hover:scale-[1.02] h-auto py-2"
                        >
                          <TrendingUp className="w-4 h-4 shrink-0 text-[hsl(var(--feature-trends))]" />
                          <span className="text-xs sm:text-sm truncate">{t("editor.tab.trends")}</span>
                          <Badge
                            variant="destructive"
                            className="absolute -top-1 -right-1 px-1 py-0 text-[8px] font-bold animate-pulse"
                          >
                            HOT
                          </Badge>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Khám phá các template xu hướng và tạo nội dung viral"
                            : "Explore trending templates and create viral content"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="batch"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-batch))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-batch))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-batch))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Upload className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Hàng loạt" : "Batch"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Xử lý nhiều ảnh cùng lúc"
                            : "Process multiple images at once"}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TabsList>
                </div>

                {/* Row 3: AI Enhancement Tools */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground px-2">
                    {language === "vi" ? "Nâng cấp AI" : "AI Enhancement"}
                  </Label>
                  <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full p-1 h-auto gap-2 bg-muted/50 backdrop-blur-sm">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="prompt-enhancer"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-prompt))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-prompt))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-prompt))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Nâng cấp Prompt" : "Prompt Enhancer"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Nâng cấp prompts với AI và lưu lịch sử"
                            : "Enhance prompts with AI and save history"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="face-enhance"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-face))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-face))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-face))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Nâng cấp mặt" : "Face Enhance"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Nâng cấp chân dung với AI"
                            : "Enhance portraits with AI"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="bg-removal"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-bg))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-bg))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-bg))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <ImageIcon2 className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Xóa nền" : "Remove BG"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Xóa hoặc thay thế nền ảnh tự động"
                            : "Remove or replace image background automatically"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="smart-crop"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-crop))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-crop))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-crop))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Crop className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Smart Crop" : "Smart Crop"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Crop thông minh cho các nền tảng social"
                            : "Smart crop for social platforms"}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TabsList>
                </div>

                {/* Row 4: Creation & Editing Tools */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground px-2">
                    {language === "vi" ? "Sáng tạo & Biên tập" : "Creation & Editing"}
                  </Label>
                  <TabsList className="grid grid-cols-2 sm:grid-cols-5 w-full p-1 h-auto gap-2 bg-muted/50 backdrop-blur-sm">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="variations"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-variations))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-variations))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-variations))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Copy className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Biến thể" : "Variations"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Tạo nhiều phiên bản khác nhau từ 1 ảnh"
                            : "Generate multiple versions from one image"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="style-mixer"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-mixer))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-mixer))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-mixer))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <Palette className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Trộn Style" : "Style Mixer"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Trộn nhiều phong cách nghệ thuật"
                            : "Mix multiple art styles"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="image-to-prompt"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-i2p))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-i2p))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-i2p))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <FileText className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Ảnh→Prompt" : "Image→Prompt"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Tạo prompt từ ảnh"
                            : "Generate prompt from image"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="manga-comic"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-manga))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-manga))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-manga))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <BookOpen className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Tạo Comic" : "Comic Creator"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Tạo truyện tranh phong cách Comic"
                            : "Create comic-style stories"}
                        </p>
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <TabsTrigger
                          value="fun-map"
                          className="flex items-center justify-center gap-1.5 sm:gap-2 data-[state=active]:bg-[hsl(var(--feature-funmap))] data-[state=active]:text-white data-[state=active]:shadow-md data-[state=active]:shadow-[hsl(var(--feature-funmap))]/20 transition-all duration-300 hover:scale-[1.02] hover:bg-[hsl(var(--feature-funmap))]/10 px-2 sm:px-3 rounded-lg data-[state=active]:scale-[1.02]"
                        >
                          <MapPin className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm truncate">
                            {language === "vi" ? "Bản đồ 3D" : "Fun Map"}
                          </span>
                        </TabsTrigger>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-xs">
                        <p className="text-sm">
                          {language === "vi"
                            ? "Tạo bản đồ 3D thú vị cho địa điểm"
                            : "Create fun 3D maps for locations"}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TabsList>
                </div>
              </div>

              <TabsContent value="studio" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <StudioTab t={t} language={language} credits={credits} />
              </TabsContent>

              <TabsContent value="restoration" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div className="space-y-6">
                  <div>
                    <h2 className="text-2xl font-bold">{t("editor.restoration.title", "Phục hồi ảnh cũ")}</h2>
                    <p className="text-sm text-muted-foreground">
                      {t("editor.restoration.description", "Khôi phục và làm mới ảnh cũ, hư hỏng với AI")}
                    </p>
                  </div>
                  <RestorationFeature />
                </div>
              </TabsContent>

              <TabsContent value="id-photo" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div className="grid lg:grid-cols-[380px_1fr] gap-6">
                  <Card className="p-6 h-fit space-y-4">
                    <h2 className="font-semibold mb-2">{t("id_photo.title")}</h2>
                    <p className="text-sm text-muted-foreground mb-4">{t("id_photo.description")}</p>

                    {/* Step 1: Upload Image */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Badge variant="default" className="h-6 w-6 rounded-full p-0 flex items-center justify-center">
                          1
                        </Badge>
                        <Label className="font-semibold">{t("id_photo.upload.title")}</Label>
                      </div>
                      <input
                        ref={idPhotoInputRef}
                        id="id-photo-input"
                        type="file"
                        accept="image/*"
                        onChange={handleIdPhotoUpload}
                        className="sr-only"
                      />
                      <label htmlFor="id-photo-input" className="w-full block">
                        <Button 
                          className="w-full pointer-events-none" 
                          variant="outline" 
                          asChild
                          disabled={isDetectingGender}
                        >
                          <span className={`${isDetectingGender ? 'pointer-events-none opacity-50' : 'cursor-pointer pointer-events-auto'}`}>
                            <Upload className="w-4 h-4 mr-2" />
                            {isDetectingGender 
                              ? (language === "vi" ? "Chờ phân tích..." : "Analyzing...")
                              : (idPhotoImage ? `✓ ${t("id_photo.upload.button")}` : t("id_photo.upload.button"))
                            }
                          </span>
                        </Button>
                      </label>
                    </div>

                    {/* Step 2: Select Background */}
                    {idPhotoGender && (
                      <div className="space-y-3 pt-3 border-t border-border animate-fade-in">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="default"
                            className="h-6 w-6 rounded-full p-0 flex items-center justify-center"
                          >
                            2
                          </Badge>
                          <Label className="font-semibold">{t("id_photo.background.title")}</Label>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            variant={idPhotoBackground === "blue" ? "default" : "outline"}
                            onClick={() => setIdPhotoBackground("blue")}
                            disabled={isProcessing}
                          >
                            🔵 {t("id_photo.background.blue")}
                          </Button>
                          <Button
                            variant={idPhotoBackground === "white" ? "default" : "outline"}
                            onClick={() => setIdPhotoBackground("white")}
                            disabled={isProcessing}
                          >
                            ⚪ {t("id_photo.background.white")}
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Step 3: Select Attire Type and Preview */}
                    {idPhotoGender && (
                      <div className="space-y-3 pt-3 border-t border-border animate-fade-in">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant="default"
                            className="h-6 w-6 rounded-full p-0 flex items-center justify-center"
                          >
                            3
                          </Badge>
                          <Label className="font-semibold">{t("id_photo.attire.title")}</Label>
                        </div>

                        {idPhotoGender === "male" ? (
                          <>
                            <div className="grid grid-cols-2 gap-2">
                              <Button
                                variant={idPhotoAttire.startsWith("vest") ? "default" : "outline"}
                                className="w-full"
                                onClick={() => setIdPhotoAttire("vest-black-formal")}
                                disabled={isProcessing}
                              >
                                Vest
                              </Button>
                              <Button
                                variant={idPhotoAttire.startsWith("shirt") ? "default" : "outline"}
                                className="w-full"
                                onClick={() => setIdPhotoAttire("shirt-white-classic")}
                                disabled={isProcessing}
                              >
                                Sơ mi
                              </Button>
                            </div>

                            {/* Vest Variants */}
                            {idPhotoAttire.startsWith("vest") && (
                              <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "vest-black-formal" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("vest-black-formal")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-slate-800 to-slate-900 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-white px-1">
                                      Vest đen
                                      <br />
                                      Cà vạt xanh
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Trang trọng</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "vest-navy-business" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("vest-navy-business")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-blue-900 to-blue-950 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-white px-1">
                                      Vest navy
                                      <br />
                                      Cà vạt sọc
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Công sở</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "vest-gray-executive" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("vest-gray-executive")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-gray-600 to-gray-800 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-white px-1">
                                      Vest xám
                                      <br />
                                      Lịch lãm
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Sang trọng</p>
                                </div>
                              </div>
                            )}

                            {/* Shirt Variants */}
                            {idPhotoAttire.startsWith("shirt") && (
                              <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "shirt-white-classic" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("shirt-white-classic")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-100 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-gray-700 px-1">
                                      Sơ mi trắng
                                      <br />
                                      Cổ điển
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Cổ điển</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "shirt-white-modern" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("shirt-white-modern")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-50 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-gray-700 px-1">
                                      Sơ mi trắng
                                      <br />
                                      Hiện đại
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Hiện đại</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "shirt-light-blue" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("shirt-light-blue")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-blue-100 to-blue-200 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-blue-900 px-1">
                                      Sơ mi xanh
                                      <br />
                                      Nhạt
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Công sở</p>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="grid grid-cols-3 gap-2">
              <Button
                variant={idPhotoAttire.startsWith("ao-dai") ? "default" : "outline"}
                className="w-full text-xs"
                onClick={() => setIdPhotoAttire("ao-dai-pink")}
                disabled={isProcessing}
              >
                Áo dài
              </Button>
                              <Button
                                variant={idPhotoAttire.startsWith("female-vest") ? "default" : "outline"}
                                className="w-full text-xs"
                                onClick={() => setIdPhotoAttire("female-vest-black")}
                                disabled={isProcessing}
                              >
                                Vest
                              </Button>
                              <Button
                                variant={idPhotoAttire.startsWith("shirt") ? "default" : "outline"}
                                className="w-full text-xs"
                                onClick={() => setIdPhotoAttire("shirt-white-classic")}
                                disabled={isProcessing}
                              >
                                Sơ mi
                              </Button>
                            </div>

                            {/* Áo dài Variants */}
                            {idPhotoAttire.startsWith("ao-dai") && (
                              <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                <div
                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "ao-dai-pink" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                  onClick={() => setIdPhotoAttire("ao-dai-pink")}
                >
                  <div className="aspect-[3/4] bg-gradient-to-b from-pink-400 to-pink-600 rounded flex items-center justify-center mb-1">
                    <div className="text-center text-[7px] text-white px-1">
                      Áo dài
                      <br />
                      Hồng
                    </div>
                  </div>
                  <p className="text-[9px] text-center font-medium">Áo dài hồng</p>
                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "ao-dai-white" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("ao-dai-white")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-100 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-gray-700 px-1">
                                      Áo dài
                                      <br />
                                      Trắng
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Áo dài trắng</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "ao-dai-blue" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("ao-dai-blue")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-blue-600 to-blue-800 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-white px-1">
                                      Áo dài
                                      <br />
                                      Xanh
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Áo dài xanh</p>
                                </div>
                              </div>
                            )}

                            {/* Female Vest Variants */}
                            {idPhotoAttire.startsWith("female-vest") && (
                              <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "female-vest-black" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("female-vest-black")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-slate-800 to-slate-900 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-white px-1">
                                      Vest đen
                                      <br />
                                      Blouse
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Công sở</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "female-vest-navy" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("female-vest-navy")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-blue-900 to-blue-950 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-white px-1">
                                      Vest navy
                                      <br />
                                      Blouse
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Chuyên nghiệp</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "female-vest-gray" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("female-vest-gray")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-gray-600 to-gray-800 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-white px-1">
                                      Vest xám
                                      <br />
                                      Lịch sự
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Lịch sự</p>
                                </div>
                              </div>
                            )}

                            {/* Female Shirt Variants */}
                            {idPhotoAttire.startsWith("shirt") && (
                              <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "shirt-white-classic" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("shirt-white-classic")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-100 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-gray-700 px-1">
                                      Sơ mi trắng
                                      <br />
                                      Cổ điển
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Cổ điển</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "shirt-white-modern" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("shirt-white-modern")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-50 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-gray-700 px-1">
                                      Sơ mi trắng
                                      <br />
                                      Hiện đại
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Hiện đại</p>
                                </div>
                                <div
                                  className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === "shirt-light-blue" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                                  onClick={() => setIdPhotoAttire("shirt-light-blue")}
                                >
                                  <div className="aspect-[3/4] bg-gradient-to-b from-blue-100 to-blue-200 rounded flex items-center justify-center mb-1">
                                    <div className="text-center text-[7px] text-blue-900 px-1">
                                      Sơ mi xanh
                                      <br />
                                      Nhạt
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-center font-medium">Công sở</p>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {/* Photo Size and Actions */}
                    {idPhotoGender && (
                      <>
                        <div className="space-y-3 pt-3 border-t border-border">
                          <Label>{t("id_photo.size.title")}</Label>
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              variant={idPhotoSize === "3x4" ? "default" : "outline"}
                              onClick={() => setIdPhotoSize("3x4")}
                              disabled={isProcessing}
                            >
                              {t("id_photo.size.3x4")}
                            </Button>
                            <Button
                              variant={idPhotoSize === "4x6" ? "default" : "outline"}
                              onClick={() => setIdPhotoSize("4x6")}
                              disabled={isProcessing}
                            >
                              {t("id_photo.size.4x6")}
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-2 pt-3 border-t border-border">
                          <Button
                            className="w-full justify-start bg-gradient-primary"
                            onClick={handleCreateIdPhoto}
                            disabled={!idPhotoImage || !idPhotoGender || isProcessing}
                          >
                            <Sparkles className="w-4 h-4 mr-2" />
                            {isProcessing ? t("editor.process.reprocess") : t("id_photo.button.generate")}
                          </Button>

                          {idPhotoResult && (
                            <Button
                              className="w-full"
                              variant="outline"
                              onClick={() => {
                                setIdPhotoResult(null);
                                setIdPhotoBrightness(0);
                                setIdPhotoContrast(0);
                                setIdPhotoSkinTone(0);
                              }}
                              disabled={isProcessing}
                            >
                              🔄 {t("id_photo.button.regenerate")}
                            </Button>
                          )}
                        </div>
                      </>
                    )}

                    {/* Image Adjustments */}
                    {idPhotoResult && (
                      <div className="space-y-4 pt-3 border-t border-border animate-fade-in">
                        <Label className="font-semibold">{t("id_photo.adjustment.title")}</Label>

                        <div className="space-y-3">
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <Label htmlFor="brightness" className="text-xs">
                                {t("id_photo.adjustment.brightness")}
                              </Label>
                              <span className="text-xs text-muted-foreground">{idPhotoBrightness}</span>
                            </div>
                            ...
                          </div>

                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={() => {
                              setIdPhotoBrightness(0);
                              setIdPhotoContrast(0);
                              setIdPhotoSkinTone(0);
                            }}
                          >
                            {t("restoration.button.upload_new", "Reset")}
                          </Button>
                        </div>

                        <div className="pt-2">
                          <Button className="w-full" onClick={handleDownloadIdPhoto}>
                            <Download className="w-4 h-4 mr-2" />
                            {t("id_photo.button.download")}
                          </Button>
                        </div>
                      </div>
                    )}
                  </Card>

                  <div className="space-y-4">
                    {idPhotoImage && (
                      <div className="grid md:grid-cols-2 gap-4">
                        <Card className="p-4">
                          <p className="text-sm font-medium text-muted-foreground mb-3">
                            {t("restoration.comparison.original")}
                          </p>
                          <img src={idPhotoImage} alt="Original" className="w-full rounded-lg" />
                        </Card>

                        <Card className="p-4">
                          <p className="text-sm font-medium text-primary mb-3">{t("id_photo.result.title")}</p>
                          {idPhotoResult ? (
                            <div className="space-y-3">
                              <img src={idPhotoResult} alt="ID Photo" className="w-full rounded-lg animate-fade-in" />
                              <Button className="w-full" onClick={handleDownloadIdPhoto}>
                                <Download className="w-4 h-4 mr-2" />
                                {t("id_photo.button.download")}
                              </Button>
                            </div>
                          ) : (
                            <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                              {isProcessing ? (
                                <div className="w-full h-full p-4 space-y-4 animate-fade-in">
                                  <Skeleton className="w-full h-full rounded-lg" />
                                  <div className="absolute inset-0 flex items-center justify-center">
                                    <div className="text-center px-8 w-full max-w-xs">
                                      <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                                      <p className="text-sm font-medium text-foreground mb-2">Đang tạo ảnh thẻ...</p>
                                      <Progress value={progress} className="mb-2" />
                                      <p className="text-xs text-muted-foreground">
                                        {Math.round(progress)}% hoàn thành
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-center text-muted-foreground">
                                  <Wand2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                  <p className="text-sm">Chọn các tùy chọn bên trái</p>
                                </div>
                              )}
                            </div>
                          )}
                        </Card>
                      </div>
                    )}

                    {/* History Section */}
                    {idPhotoHistory.length > 0 && (
                      <Card className="p-6 mt-6">
                        <h3 className="font-semibold mb-4 flex items-center gap-2">
                          <Badge variant="outline">History</Badge>
                          {t("id_photo.history.title")} ({idPhotoHistory.length})
                        </h3>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                          {idPhotoHistory.map((item) => (
                            <div
                              key={item.id}
                              className="group relative cursor-pointer transition-transform hover:scale-105"
                              onClick={() => {
                                setIdPhotoResult(item.imageUrl);
                                setIdPhotoGender(item.gender);
                                setIdPhotoAttire(item.attire);
                                setIdPhotoBackground(item.background);
                                toast.success("Đã tải ảnh từ lịch sử!");
                              }}
                            >
                              <div className="aspect-[3/4] rounded-lg overflow-hidden border-2 border-border group-hover:border-primary">
                                <img src={item.imageUrl} alt="History" className="w-full h-full object-cover" />
                              </div>
                              <div className="mt-2 text-xs text-muted-foreground text-center">
                                {item.gender === "male" ? "👔" : "👗"} {item.background === "blue" ? "🔵" : "⚪"}
                              </div>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}

                    {!idPhotoImage && (
                      <Card className="p-8 min-h-[500px] flex items-center justify-center bg-gradient-card">
                        <div className="text-center space-y-4">
                          <Upload className="w-16 h-16 mx-auto text-muted-foreground/50" />
                          <div>
                            <p className="text-lg font-medium text-muted-foreground">{t("id_photo.title")}</p>
                            <p className="text-sm text-muted-foreground/70">{t("id_photo.upload.description")}</p>
                          </div>
                        </div>
                      </Card>
                    )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="generate" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Tạo ảnh AI từ văn bản" : "AI Text-to-Image Generation"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Tạo ảnh mới hoàn toàn từ mô tả văn bản với AI"
                        : "Generate completely new images from text descriptions with AI"}
                    </p>
                  </div>
                  <TextToImageTab credits={credits.credits} initialPrompt={generatedPrompt} />
                </div>
              </TabsContent>

              <TabsContent value="prompt-enhancer" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Nâng cấp Prompt với AI" : "AI Prompt Enhancer"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Tối ưu hóa prompts của bạn với AI, lưu lịch sử và templates"
                        : "Optimize your prompts with AI, save history and templates"}
                    </p>
                  </div>
                  <PromptEnhancer onRunPrompt={(prompt) => {
                    setGeneratedPrompt(prompt);
                    setActiveTab("generate");
                  }} />
                </div>
              </TabsContent>

              <TabsContent value="bg-removal" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Xóa & Thay nền AI" : "AI Background Removal"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Xóa hoặc thay thế nền ảnh tự động với AI"
                        : "Remove or replace image backgrounds automatically with AI"}
                    </p>
                  </div>
                  <BackgroundRemoval />
                </div>
              </TabsContent>

              <TabsContent value="variations" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Tạo biến thể ảnh" : "Image Variations"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Tạo nhiều phiên bản khác nhau từ 1 ảnh gốc"
                        : "Generate multiple versions from one original image"}
                    </p>
                  </div>
                  <ImageVariations />
                </div>
              </TabsContent>

              <TabsContent value="batch" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Xử lý hàng loạt" : "Batch Processing"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Upload và xử lý nhiều ảnh cùng lúc"
                        : "Upload and process multiple images at once"}
                    </p>
                  </div>
                  <BatchProcessing />
                </div>
              </TabsContent>

              <TabsContent value="smart-crop" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Smart Crop & Resize" : "Smart Crop & Resize"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Crop thông minh cho các nền tảng social media"
                        : "Smart crop for social media platforms"}
                    </p>
                  </div>
                  <SmartCropResize />
                </div>
              </TabsContent>

              <TabsContent value="face-enhance" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Nâng cấp khuôn mặt AI" : "AI Face Enhancement"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Nâng cấp chân dung chuyên nghiệp với AI"
                        : "Professional portrait enhancement with AI"}
                    </p>
                  </div>
                  <FaceEnhancement />
                </div>
              </TabsContent>

              <TabsContent value="image-to-prompt" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Ảnh sang Prompt" : "Image to Prompt"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Tạo prompt mô tả từ ảnh với AI"
                        : "Generate descriptive prompts from images with AI"}
                    </p>
                  </div>
                  <ImageToPrompt />
                </div>
              </TabsContent>

              <TabsContent value="couple-photo" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <CouplePhotoEditor t={t} language={language} credits={credits.credits} />
              </TabsContent>

              <TabsContent value="style-mixer" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Trộn phong cách nghệ thuật" : "Art Style Mixer"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Trộn nhiều phong cách nghệ thuật vào một ảnh"
                        : "Mix multiple art styles into one image"}
                    </p>
                  </div>
                  <ArtStyleMixer />
                </div>
              </TabsContent>

              <TabsContent value="manga-comic" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Tạo truyện tranh Comic" : "Comic Creator"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Tạo truyện tranh phong cách Comic với khung tranh và lời thoại"
                        : "Create comic-style stories with panels and speech bubbles"}
                    </p>
                  </div>
                  <MangaComicCreator />
                </div>
              </TabsContent>

              <TabsContent value="collection" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Bộ Sưu Tập Ảnh AI" : "AI Image Collection"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Tạo nhiều biến thể ảnh từ một chủ đề với AI gợi ý. Thêm prompt thủ công hoặc để AI gợi ý các góc chụp, đạo cụ khác nhau."
                        : "Generate multiple image variations from one theme with AI suggestions. Add prompts manually or let AI suggest different angles, props, and compositions."}
                    </p>
                  </div>
                  <CollectionGenerator credits={credits.credits} />
                </div>
              </TabsContent>

              <TabsContent value="fun-map" className="animate-in slide-in-from-bottom-4 fade-in duration-300">
                <div>
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold">
                      {language === "vi" ? "Tạo Bản Đồ Thú Vị" : "Fun Map Generator"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi"
                        ? "Tạo bản đồ 3D đẹp mắt cho bất kỳ địa điểm nào. AI tự động phân tích địa danh và tạo bản đồ phong cách diorama, isometric hoặc minh họa."
                        : "Create beautiful 3D maps for any location. AI automatically analyzes landmarks and creates diorama, isometric, or illustrated style maps."}
                    </p>
                  </div>
                  
                  <Tabs defaultValue="create" className="w-full">
                    <TabsList className="grid w-full max-w-md grid-cols-3 mb-6">
                      <TabsTrigger value="create" className="flex items-center gap-2">
                        <Wand2 className="w-4 h-4" />
                        {language === "vi" ? "Tạo mới" : "Create"}
                      </TabsTrigger>
                      <TabsTrigger value="history" className="flex items-center gap-2">
                        <HistoryIcon className="w-4 h-4" />
                        {language === "vi" ? "Lịch sử" : "History"}
                      </TabsTrigger>
                      <TabsTrigger value="guide" className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4" />
                        {language === "vi" ? "Hướng dẫn" : "Guide"}
                      </TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="create">
                      <FunMapGenerator credits={credits.credits} />
                    </TabsContent>
                    
                    <TabsContent value="history">
                      <FunMapHistory />
                    </TabsContent>

                    <TabsContent value="guide">
                      <FunMapGuideLibrary />
                    </TabsContent>
                  </Tabs>
                </div>
              </TabsContent>

            </Tabs>
            </div>
            
            {/* Right Sidebar Ad */}
            <div className="hidden xl:block w-[300px] shrink-0">
              <AdSidebar side="right" />
            </div>
          </div>
        </main>
        <Dialog open={quotaDialogOpen} onOpenChange={setQuotaDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("editor.quota_dialog.title")}</DialogTitle>
              <DialogDescription>{t("editor.quota_dialog.description")}</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>

        {/* Image Compression Progress */}
        <Dialog open={isCompressing} onOpenChange={() => {}}>
          <DialogContent className="sm:max-w-md">
            <ImageCompressionProgress progress={compressionProgress} fileName={compressingFileName} />
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
