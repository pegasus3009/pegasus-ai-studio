import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Upload, Download, Wand2, Sparkles, Copy, Heart, Trash2, Plus, Minus, X, History as HistoryIcon, Image as ImageIcon2, TrendingUp } from "lucide-react";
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
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { cropAndResizeImage, compressImage } from "@/lib/imageUtils";
import { AddCustomStyleDialog } from "@/components/AddCustomStyleDialog";
import { ProcessingProgress } from "@/components/ProcessingProgress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { RestorationFeature } from "@/components/RestorationFeature";
import { useLanguage } from "@/contexts/LanguageContext";
import { CreativeStylesLibrary } from "@/components/CreativeStylesLibrary";
import { ImageComparisonSlider } from "@/components/ImageComparisonSlider";

// Studio component with integrated trends functionality
interface TrendTemplate {
  id: string;
  title: string;
  description: string;
  tag: string;
  base_prompt: string;
  preview_image_url: string | null;
  custom_prompts: string[];
}

export default function Studio() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  
  // Read tab from URL query params
  const [searchParams] = useState(() => new URLSearchParams(window.location.search));
  const tabFromUrl = searchParams.get('tab');
  
  const [activeTab, setActiveTab] = useState(() => {
    return tabFromUrl || sessionStorage.getItem('studio_active_tab') || 'remix';
  });
  
  // Persist active tab
  useEffect(() => {
    sessionStorage.setItem('studio_active_tab', activeTab);
  }, [activeTab]);
  const [selectedImage, setSelectedImage] = useState<string | null>(() => {
    return sessionStorage.getItem('studio_selected') || null;
  });
  const [processedImage, setProcessedImage] = useState<string | null>(() => {
    return sessionStorage.getItem('studio_processed') || null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [customPrompt, setCustomPrompt] = useState(() => {
    return sessionStorage.getItem('studio_prompt') || "";
  });
  const [enhanceOptions, setEnhanceOptions] = useState(() => {
    const saved = sessionStorage.getItem('studio_enhance_options');
    return saved ? JSON.parse(saved) : {
      preserveFace: false,
      replaceFace: false,
      addPerson: false
    };
  });
  const [faceImage, setFaceImage] = useState<string | null>(() => {
    return sessionStorage.getItem('studio_face') || null;
  });
  const [personImage, setPersonImage] = useState<string | null>(() => {
    return sessionStorage.getItem('studio_person') || null;
  });
  const [personPrompt, setPersonPrompt] = useState(() => {
    return sessionStorage.getItem('studio_person_prompt') || "";
  });
  
  // Style Mimic states
  const [baseImage, setBaseImage] = useState<string | null>(() => {
    return sessionStorage.getItem('studio_base') || null;
  });
  const [referenceImage, setReferenceImage] = useState<string | null>(() => {
    return sessionStorage.getItem('studio_reference') || null;
  });
  const [mimicResult, setMimicResult] = useState<string | null>(() => {
    return sessionStorage.getItem('studio_mimic_result') || null;
  });
  const [selectedStylePreset, setSelectedStylePreset] = useState<string | null>(null);
  const [mimicPrompt, setMimicPrompt] = useState(() => {
    return sessionStorage.getItem('studio_mimic_prompt') || "";
  });
  const [styleIntensity, setStyleIntensity] = useState(() => {
    const saved = sessionStorage.getItem('studio_style_intensity');
    return saved ? parseInt(saved) : 100;
  });
  const [selectedStyles, setSelectedStyles] = useState<Array<{id: string, name: string, weight: number}>>([]);
  const [customStylePresets, setCustomStylePresets] = useState<Array<{
    id: string;
    name: string;
    description: string;
    imageUrl: string;
  }>>([]);
  
  // Auto-analyze and quota dialog states
  const [autoAnalyzeOnUpload, setAutoAnalyzeOnUpload] = useState(() => {
    return localStorage.getItem('studio_auto_analyze') !== 'false';
  });
  const [quotaDialogOpen, setQuotaDialogOpen] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  // Persist state to sessionStorage
  useEffect(() => {
    if (selectedImage) {
      try {
        sessionStorage.setItem('studio_selected', selectedImage);
      } catch (e) {
        console.warn('Could not save image to storage (quota exceeded)');
      }
    } else {
      sessionStorage.removeItem('studio_selected');
    }
  }, [selectedImage]);

  useEffect(() => {
    if (processedImage) {
      try {
        sessionStorage.setItem('studio_processed', processedImage);
      } catch (e) {
        console.warn('Could not save image to storage (quota exceeded)');
      }
    } else {
      sessionStorage.removeItem('studio_processed');
    }
  }, [processedImage]);

  useEffect(() => {
    sessionStorage.setItem('studio_prompt', customPrompt);
  }, [customPrompt]);

  useEffect(() => {
    sessionStorage.setItem('studio_enhance_options', JSON.stringify(enhanceOptions));
  }, [enhanceOptions]);

  useEffect(() => {
    if (faceImage) {
      try {
        sessionStorage.setItem('studio_face', faceImage);
      } catch (e) {
        console.warn('Could not save image to storage (quota exceeded)');
      }
    } else {
      sessionStorage.removeItem('studio_face');
    }
  }, [faceImage]);

  useEffect(() => {
    if (personImage) {
      try {
        sessionStorage.setItem('studio_person', personImage);
      } catch (e) {
        console.warn('Could not save image to storage (quota exceeded)');
      }
    } else {
      sessionStorage.removeItem('studio_person');
    }
  }, [personImage]);

  useEffect(() => {
    sessionStorage.setItem('studio_person_prompt', personPrompt);
  }, [personPrompt]);

  useEffect(() => {
    if (baseImage) {
      try {
        sessionStorage.setItem('studio_base', baseImage);
      } catch (e) {
        console.warn('Could not save image to storage (quota exceeded)');
      }
    } else {
      sessionStorage.removeItem('studio_base');
    }
  }, [baseImage]);

  useEffect(() => {
    if (referenceImage) {
      try {
        sessionStorage.setItem('studio_reference', referenceImage);
      } catch (e) {
        console.warn('Could not save image to storage (quota exceeded)');
      }
    } else {
      sessionStorage.removeItem('studio_reference');
    }
  }, [referenceImage]);

  useEffect(() => {
    if (mimicResult) {
      try {
        sessionStorage.setItem('studio_mimic_result', mimicResult);
      } catch (e) {
        console.warn('Could not save image to storage (quota exceeded)');
      }
    } else {
      sessionStorage.removeItem('studio_mimic_result');
    }
  }, [mimicResult]);

  useEffect(() => {
    sessionStorage.setItem('studio_mimic_prompt', mimicPrompt);
  }, [mimicPrompt]);

  useEffect(() => {
    sessionStorage.setItem('studio_style_intensity', styleIntensity.toString());
  }, [styleIntensity]);
  
  useEffect(() => {
    localStorage.setItem('studio_auto_analyze', String(autoAnalyzeOnUpload));
  }, [autoAnalyzeOnUpload]);
  
  // ID Photo states
  const [idPhotoImage, setIdPhotoImage] = useState<string | null>(null);
  const [idPhotoResult, setIdPhotoResult] = useState<string | null>(null);
  const [idPhotoGender, setIdPhotoGender] = useState<'male' | 'female' | null>(null);
  const [suggestedGender, setSuggestedGender] = useState<'male' | 'female' | null>(null);
  const [idPhotoAttire, setIdPhotoAttire] = useState<string>('vest-black-formal');
  const [idPhotoBackground, setIdPhotoBackground] = useState<'blue' | 'white'>('blue');
  const [idPhotoBrightness, setIdPhotoBrightness] = useState<number>(0);
  const [idPhotoContrast, setIdPhotoContrast] = useState<number>(0);
  const [idPhotoSkinTone, setIdPhotoSkinTone] = useState<number>(0);
  const [idPhotoSize, setIdPhotoSize] = useState<'3x4' | '4x6'>('3x4');
  const [idPhotoHistory, setIdPhotoHistory] = useState<Array<{
    id: string;
    imageUrl: string;
    gender: 'male' | 'female';
    attire: string;
    background: 'blue' | 'white';
    timestamp: number;
  }>>([]);
  
  // Trends states
  const [trendsUploadedImage, setTrendsUploadedImage] = useState<string | null>(() => {
    return sessionStorage.getItem('trends_uploaded') || null;
  });
  const [trendsProcessing, setTrendsProcessing] = useState(false);
  const [trendsSelectedStyle, setTrendsSelectedStyle] = useState<string | null>(null);
  const [trendsProgress, setTrendsProgress] = useState(0);
  const [trends, setTrends] = useState<TrendTemplate[]>([]);
  const [loadingTrends, setLoadingTrends] = useState(true);
  const [trendsReferenceImage, setTrendsReferenceImage] = useState<string | null>(null);
  const [trendsAnalyzedPrompt, setTrendsAnalyzedPrompt] = useState("");
  const [trendsIsAnalyzing, setTrendsIsAnalyzing] = useState(false);
  const [trendsCustomPrompt, setTrendsCustomPrompt] = useState("");
  const [trendsAutoAnalyze, setTrendsAutoAnalyze] = useState(() => {
    return localStorage.getItem('trends_auto_analyze') !== 'false';
  });
  const [trendsProcessedImage, setTrendsProcessedImage] = useState<string | null>(null);
  const [trendsLastUsedPrompt, setTrendsLastUsedPrompt] = useState<string>("");
  const [trendsQuotaDialogOpen, setTrendsQuotaDialogOpen] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const faceInputRef = useRef<HTMLInputElement>(null);
  const personInputRef = useRef<HTMLInputElement>(null);
  const baseImageRef = useRef<HTMLInputElement>(null);
  const referenceImageRef = useRef<HTMLInputElement>(null);
  const idPhotoInputRef = useRef<HTMLInputElement>(null);
  const trendsFileInputRef = useRef<HTMLInputElement>(null);

  // Style presets library
  const stylePresets = [
    {
      id: 'van-gogh',
      name: 'Van Gogh',
      description: 'Starry night impressionist style',
      imageUrl: 'https://images.unsplash.com/photo-1578301978162-7aae4d755744?w=400&h=400&fit=crop'
    },
    {
      id: 'anime',
      name: 'Anime',
      description: 'Japanese anime art style',
      imageUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=400&h=400&fit=crop'
    },
    {
      id: 'watercolor',
      name: 'Watercolor',
      description: 'Soft watercolor painting',
      imageUrl: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=400&h=400&fit=crop'
    },
    {
      id: 'oil-painting',
      name: 'Oil Painting',
      description: 'Classic oil painting texture',
      imageUrl: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=400&h=400&fit=crop'
    },
    {
      id: 'sketch',
      name: 'Pencil Sketch',
      description: 'Hand-drawn pencil sketch',
      imageUrl: 'https://images.unsplash.com/photo-1604871000636-074fa5117945?w=400&h=400&fit=crop'
    },
    {
      id: 'pop-art',
      name: 'Pop Art',
      description: 'Bold pop art style',
      imageUrl: 'https://images.unsplash.com/photo-1541961017774-22349e4a1262?w=400&h=400&fit=crop'
    },
    {
      id: 'cyberpunk',
      name: 'Cyberpunk',
      description: 'Neon cyberpunk aesthetic',
      imageUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&h=400&fit=crop'
    },
    {
      id: 'vintage',
      name: 'Vintage Film',
      description: 'Retro vintage photography',
      imageUrl: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=400&h=400&fit=crop'
    }
  ];
  
  useEffect(() => {
    if (!user) {
      toast.error("Please sign in to use the AI Editor");
      navigate("/auth");
    } else {
      loadCustomStyles();
      fetchTrends();
    }
  }, [user, navigate]);
  
  // Trends useEffects
  useEffect(() => {
    localStorage.setItem('trends_auto_analyze', String(trendsAutoAnalyze));
  }, [trendsAutoAnalyze]);

  useEffect(() => {
    if (trendsUploadedImage) {
      try {
        sessionStorage.setItem('trends_uploaded', trendsUploadedImage);
      } catch (e) {
        console.warn('Could not save image to storage (quota exceeded)');
      }
    } else {
      sessionStorage.removeItem('trends_uploaded');
    }
  }, [trendsUploadedImage]);

  const loadCustomStyles = async () => {
    try {
      const { data, error } = await supabase
        .from('custom_style_presets')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      const formattedStyles = (data || []).map((style: any) => ({
        id: `custom-${style.id}`,
        name: style.name,
        description: style.description || '',
        imageUrl: style.image_url
      }));
      
      setCustomStylePresets(formattedStyles);
    } catch (error) {
      console.error('Error loading custom styles:', error);
    }
  };

  const handleDeleteCustomStyle = async (styleId: string) => {
    if (!confirm("Xóa phong cách này khỏi thư viện?")) return;

    try {
      // Extract the actual UUID from the custom-{uuid} format
      const actualId = styleId.replace('custom-', '');
      
      const { error } = await supabase
        .from('custom_style_presets')
        .delete()
        .eq('id', actualId);

      if (error) throw error;
      
      toast.success("Đã xóa phong cách!");
      loadCustomStyles();
      
      // Clear selection if this style was selected
      if (selectedStylePreset === styleId) {
        setSelectedStylePreset(null);
        setReferenceImage(null);
      }
    } catch (error: any) {
      console.error('Error deleting custom style:', error);
      toast.error(error.message || "Không thể xóa. Vui lòng thử lại.");
    }
  };
  
  // Trends functions
  const fetchTrends = async () => {
    const { data, error } = await supabase
      .from("trend_templates")
      .select("id, title, description, tag, base_prompt, preview_image_url, custom_prompts")
      .eq("is_active", true)
      .order("display_order", { ascending: true });

    if (error) {
      console.error("Error fetching trends:", error);
    } else {
      const formattedData = (data || []).map(trend => ({
        ...trend,
        custom_prompts: Array.isArray(trend.custom_prompts) ? trend.custom_prompts as string[] : []
      }));
      setTrends(formattedData);
    }
    setLoadingTrends(false);
  };

  const handleTrendsImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setTrendsUploadedImage(event.target?.result as string);
        toast.success("Ảnh đã được tải lên thành công! Chọn phong cách để áp dụng.");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleApplyTrendStyle = async (trendTitle: string, trendPrompt: string, imageOverride?: string, templateImageUrl?: string) => {
    const imageToUse = imageOverride || trendsUploadedImage;
    
    if (!imageToUse) {
      toast.error("Vui lòng tải ảnh lên trước!");
      return;
    }

    setTrendsProcessing(true);
    setTrendsSelectedStyle(trendTitle);
    setTrendsProgress(0);
    toast.info(`Đang áp dụng ${trendTitle}...`);

    try {
      setTrendsProgress(10);
      const compressedImage = await compressImage(imageToUse, 2, 2048);
      setTrendsProgress(20);
      
      // If we have a template image, compress it too
      let compressedTemplate;
      if (templateImageUrl) {
        compressedTemplate = await compressImage(templateImageUrl, 2, 2048);
      }
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để áp dụng phong cách");
        navigate("/auth");
        return;
      }

      setTrendsProgress(30);
      
      const requestBody: any = { 
        imageUrl: compressedImage,
        operation: 'trend',
        prompt: trendPrompt,
        trendId: trendTitle,
        language: language
      };
      
      // Add template as reference image for creative styles
      if (compressedTemplate) {
        requestBody.referenceImage = compressedTemplate;
      }
      
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: requestBody,
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      setTrendsProgress(60);

      if (error) {
        throw new Error(error.message || 'Xử lý ảnh thất bại');
      }

      if (!data) {
        throw new Error('Không nhận được phản hồi từ server');
      }

      if (data.error) {
        throw new Error(data.error);
      }

      setTrendsProgress(90);

      if (data.processedImageUrl) {
        setTrendsProgress(100);
        setTrendsProcessedImage(data.processedImageUrl);
        setTrendsLastUsedPrompt(trendPrompt);
        
        if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
          toast.success(`Áp dụng phong cách thành công! Còn lại ${data.remainingQuota}/5 ảnh hôm nay.`);
        } else if (data.isPremium) {
          toast.success("Áp dụng phong cách thành công! (Premium - Không giới hạn)");
        } else {
          toast.success("Áp dụng phong cách thành công!");
        }
      } else {
        throw new Error("Không nhận được ảnh đã xử lý");
      }
    } catch (error: any) {
      console.error('Style application error:', error);
      
      const errorMsg = error?.message || String(error);
      const lower = errorMsg.toLowerCase();
      
      if (lower.includes('quota') || lower.includes('hết quota')) {
        setTrendsQuotaDialogOpen(true);
      } else if (lower.includes('giới hạn') && lower.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else {
        toast.error(errorMsg || "Không thể áp dụng phong cách. Vui lòng thử lại.");
      }
    } finally {
      setTrendsProcessing(false);
      setTrendsSelectedStyle(null);
      setTimeout(() => setTrendsProgress(0), 1000);
    }
  };

  const handleApplyCustomTrendStyle = async () => {
    const imageToProcess = trendsUploadedImage || trendsReferenceImage;
    
    if (!imageToProcess) {
      toast.error("Vui lòng tải ảnh lên (phần trên hoặc ảnh tham chiếu)!");
      return;
    }

    if (!trendsCustomPrompt.trim()) {
      toast.error("Vui lòng nhập hoặc phân tích prompt!");
      return;
    }

    if (!trendsUploadedImage && trendsReferenceImage) {
      setTrendsUploadedImage(trendsReferenceImage);
    }

    await handleApplyTrendStyle("Custom Style", trendsCustomPrompt, imageToProcess);
  };

  const handleTrendsReferenceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const imageData = event.target?.result as string;
        setTrendsReferenceImage(imageData);
        
        if (!trendsAutoAnalyze) {
          toast.success("Ảnh tham chiếu đã được tải lên!");
          return;
        }
        
        toast.success("Ảnh tham chiếu đã được tải lên! Đang phân tích...");
        setTrendsIsAnalyzing(true);
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            toast.error("Vui lòng đăng nhập");
            setTrendsIsAnalyzing(false);
            return;
          }

          const { data, error } = await supabase.functions.invoke('process-image', {
            body: { 
              imageUrl: imageData, 
              operation: 'analyze-style',
              language: language
            },
            headers: {
              Authorization: `Bearer ${session.access_token}`
            }
          });

          if (error || data?.error) {
            const errorMsg = data?.error || error?.message || 'Phân tích thất bại';
            if (errorMsg.toLowerCase().includes('quota') || errorMsg.toLowerCase().includes('hết quota')) {
              setTrendsQuotaDialogOpen(true);
              return;
            }
            throw new Error(errorMsg);
          }

          if (data?.prompt) {
            const characterNote = "\n\n⚠️ GHI CHÚ QUAN TRỌNG: Giữ nguyên nhân vật, khuôn mặt, tư thế và bố cục từ ảnh gốc. CHỈ áp dụng phong cách nghệ thuật, màu sắc, texture và kỹ thuật từ ảnh tham chiếu này vào ảnh gốc.";
            const enhancedPrompt = data.prompt + characterNote;
            setTrendsAnalyzedPrompt(enhancedPrompt);
            setTrendsCustomPrompt(enhancedPrompt);
            toast.success("Đã phân tích ảnh thành công! Lưu ý: Sẽ giữ nguyên nhân vật từ ảnh gốc.");
          }
        } catch (error: any) {
          console.error('Analysis error:', error);
          const errorMsg = error?.message || "Không thể phân tích ảnh";
          toast.error(`${errorMsg}. Vui lòng nhập prompt thủ công.`);
        } finally {
          setTrendsIsAnalyzing(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyzeTrendsImage = async () => {
    if (!trendsReferenceImage) {
      toast.error("Vui lòng tải ảnh tham chiếu lên!");
      return;
    }

    setTrendsIsAnalyzing(true);
    toast.info("Đang phân tích ảnh...");

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập");
        return;
      }

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: trendsReferenceImage, 
          operation: 'analyze-style',
          language: language
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Phân tích thất bại');
      }

      if (data?.prompt) {
        const characterNote = "\n\n⚠️ GHI CHÚ QUAN TRỌNG: Giữ nguyên nhân vật, khuôn mặt, tư thế và bố cục từ ảnh gốc. CHỈ áp dụng phong cách nghệ thuật, màu sắc, texture và kỹ thuật từ ảnh tham chiếu này vào ảnh gốc.";
        const enhancedPrompt = data.prompt + characterNote;
        setTrendsAnalyzedPrompt(enhancedPrompt);
        setTrendsCustomPrompt(enhancedPrompt);
        toast.success("Đã phân tích ảnh thành công! Lưu ý: Sẽ giữ nguyên nhân vật từ ảnh gốc.");
      }
    } catch (error: any) {
      console.error('Analysis error:', error);
      const msg = error?.message || "Không thể phân tích ảnh";
      if (msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('hết quota')) {
        setTrendsQuotaDialogOpen(true);
      } else {
        toast.error(msg);
      }
    } finally {
      setTrendsIsAnalyzing(false);
    }
  };
  
  const handleCreativeStyleSelect = () => {
    // No longer needed - dialog handles everything internally
  };


  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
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
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            toast.error("Vui lòng đăng nhập");
            setIsAnalyzingImage(false);
            return;
          }

          const { data, error } = await supabase.functions.invoke('process-image', {
            body: { 
              imageUrl: imageData, 
              operation: 'analyze-style',
              language: language
            },
            headers: {
              Authorization: `Bearer ${session.access_token}`
            }
          });

          if (error || data?.error) {
            const errorMsg = data?.error || error?.message || 'Phân tích thất bại';
            if (errorMsg.toLowerCase().includes('quota') || errorMsg.toLowerCase().includes('hết quota')) {
              setQuotaDialogOpen(true);
              return;
            }
            throw new Error(errorMsg);
          }

          if (data?.prompt) {
            setCustomPrompt(data.prompt);
            toast.success("Đã phân tích ảnh thành công! AI đã đề xuất cách tăng cường chất lượng.");
          }
        } catch (error: any) {
          console.error('Analysis error:', error);
          const msg = error?.message || "Không thể phân tích ảnh";
          if (msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('hết quota')) {
            setQuotaDialogOpen(true);
          } else {
            toast.error(`${msg}. Bạn vẫn có thể nhập mô tả thủ công.`);
          }
        } finally {
          setIsAnalyzingImage(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFaceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setFaceImage(event.target?.result as string);
        toast.success("Ảnh khuôn mặt đã được tải lên!");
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
        toast.success("Ảnh nhân vật đã được tải lên!");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBaseImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setBaseImage(event.target?.result as string);
        setMimicResult(null);
        toast.success("Ảnh gốc đã được tải lên!");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleReferenceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG, WEBP hoặc GIF.");
        return;
      }
      const maxSize = 10 * 1024 * 1024;
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 10MB.");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setReferenceImage(event.target?.result as string);
        setSelectedStylePreset(null); // Clear preset when uploading custom image
        toast.success("Ảnh tham chiếu đã được tải lên!");
      };
      reader.readAsDataURL(file);
    }
  };

  const detectGender = async (imageUrl: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: imageUrl,
          operation: 'detect-gender'
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (!error && data?.gender) {
        setSuggestedGender(data.gender);
        setIdPhotoGender(data.gender);
        setIdPhotoAttire(data.gender === 'male' ? 'vest-black-formal' : 'ao-dai-red');
      }
    } catch (error) {
      console.error('Gender detection error:', error);
    }
  };

  const handleIdPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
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
        toast.success("Ảnh đã được tải lên! Đang phát hiện giới tính...");
        
        // Auto-detect gender
        await detectGender(imageData);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSelectStylePreset = (preset: typeof stylePresets[0]) => {
    setReferenceImage(preset.imageUrl);
    setSelectedStylePreset(preset.id);
    
    // Single selection mode - clear and add only this style
    setSelectedStyles([{ id: preset.id, name: preset.name, weight: 100 }]);
    toast.success(`Đã chọn phong cách ${preset.name}!`);
  };

  const handleToggleMultiStyle = (preset: typeof stylePresets[0]) => {
    const exists = selectedStyles.find(s => s.id === preset.id);
    if (exists) {
      // Remove style
      const newStyles = selectedStyles.filter(s => s.id !== preset.id);
      setSelectedStyles(newStyles);
      
      // Update reference image blend
      if (newStyles.length > 0) {
        const topStyle = stylePresets.find(p => p.id === newStyles[0].id);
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
      const normalized = selectedStyles.map(s => ({
        ...s,
        weight: Math.floor((s.weight / totalWeight) * (100 - newWeight))
      }));
      
      setSelectedStyles([...normalized, { id: preset.id, name: preset.name, weight: newWeight }]);
      toast.success(`Đã thêm ${preset.name}!`);
    }
  };

  const handleUpdateStyleWeight = (styleId: string, newWeight: number) => {
    setSelectedStyles(prev => 
      prev.map(s => s.id === styleId ? { ...s, weight: newWeight } : s)
    );
  };

  const handleEnhance = async () => {
    if (!selectedImage) return;

    // Validate options
    if (enhanceOptions.replaceFace && !faceImage) {
      toast.error("Vui lòng tải lên ảnh khuôn mặt để thay thế!");
      return;
    }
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
      const compressedFaceImage = faceImage ? await compressImage(faceImage, 1, 1024) : null;
      const compressedPersonImage = personImage ? await compressImage(personImage, 1, 1024) : null;
      setProgress(20);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please sign in to use AI enhancement");
        navigate("/auth");
        return;
      }

      setProgress(30);
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: compressedImage,
          operation: 'enhance',
          prompt: customPrompt,
          options: {
            ...enhanceOptions,
            faceImage: enhanceOptions.replaceFace ? compressedFaceImage : null,
            personImage: enhanceOptions.addPerson ? compressedPersonImage : null,
            personPrompt: enhanceOptions.addPerson ? personPrompt : null
          }
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      setProgress(60);

      if (error) {
        console.error('Enhancement error:', error);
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
      console.error('Enhancement error:', error);
      const errorMsg = error?.message || String(error);
      const lower = errorMsg.toLowerCase();
      if (lower.includes('quota') || lower.includes('hết quota')) {
        setQuotaDialogOpen(true);
      } else if (lower.includes('giới hạn') && lower.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else if (lower.includes('rate limit')) {
        toast.error("AI usage limit reached. Please try again later.");
      } else if (lower.includes('credits')) {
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
      setProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + Math.random() * 15;
      });
    }, 500);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để sử dụng AI");
        navigate("/auth");
        return;
      }

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: baseImage,
          referenceImage: referenceImage,
          operation: 'mimic-style',
          prompt: mimicPrompt,
          intensity: styleIntensity,
          blendStyles: selectedStyles.length > 1 ? selectedStyles : null
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error) {
        console.error('Style mimic error:', error);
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
      console.error('Style mimic error:', error);
      const errorMsg = error?.message || String(error);
      if (errorMsg.includes('giới hạn') && errorMsg.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else if (errorMsg.includes('Rate limit')) {
        toast.error("Đã vượt quá giới hạn AI. Vui lòng thử lại sau.");
      } else if (errorMsg.includes('credits')) {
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

    const link = document.createElement('a');
    link.href = imageToDownload;
    link.download = `edited-${Date.now()}.png`;
    link.click();
    toast.success("Image downloaded!");
  };

  const handleDownloadMimic = () => {
    if (!mimicResult) return;
    const link = document.createElement('a');
    link.href = mimicResult;
    link.download = `mimic-style-${Date.now()}.png`;
    link.click();
    toast.success("Ảnh đã được tải xuống!");
  };

  const handleCreateIdPhoto = async () => {
    if (!idPhotoImage) {
      toast.error("Vui lòng tải lên ảnh chân dung!");
      return;
    }

    setIsProcessing(true);
    setProgress(0);
    toast.info("Đang tạo ảnh thẻ chuyên nghiệp...");

    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + Math.random() * 15;
      });
    }, 500);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập để sử dụng AI");
        navigate("/auth");
        return;
      }

      const attireDescriptions: { [key: string]: string } = {
        'vest-black-formal': 'formal black suit vest and jacket with white dress shirt and solid navy tie, professional business attire',
        'vest-navy-business': 'navy blue suit vest and jacket with white dress shirt and striped tie, business professional',
        'vest-gray-executive': 'charcoal gray suit vest and jacket with white dress shirt and elegant tie, executive style',
        'ao-dai-red': 'traditional Vietnamese red áo dài with elegant collar and flowing design',
        'ao-dai-white': 'traditional Vietnamese white áo dài with delicate embroidery',
        'ao-dai-blue': 'traditional Vietnamese royal blue áo dài with elegant patterns',
        'female-vest-black': 'formal black blazer vest with white blouse, professional business attire for women',
        'female-vest-navy': 'navy blue blazer vest with white blouse, business professional for women',
        'female-vest-gray': 'elegant gray blazer vest with white blouse, executive style for women',
        'shirt-white-classic': 'crisp white dress shirt with classic collar, professional look',
        'shirt-white-modern': 'modern white dress shirt with contemporary fit',
        'shirt-light-blue': 'light blue dress shirt, professional business casual'
      };

      const prompt = `Create a professional passport-style ID photo (half-body portrait, bán thân): wearing ${attireDescriptions[idPhotoAttire]}, ${idPhotoBackground} solid background, professional studio lighting, straight-on centered composition, passport photo style with shoulders and upper torso visible, formal ID photograph`;

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: idPhotoImage,
          operation: 'enhance',
          prompt: prompt,
          options: {
            preserveFace: true,
            idPhoto: true,
            backgroundColor: idPhotoBackground
          }
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      if (error) {
        console.error('ID photo creation error:', error);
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
          timestamp: Date.now()
        };
        setIdPhotoHistory(prev => [historyItem, ...prev].slice(0, 10)); // Keep last 10
        
        toast.success("Ảnh thẻ đã được tạo thành công!");
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error('ID photo creation error:', error);
      if (error.message?.includes('Rate limit')) {
        toast.error("Đã vượt quá giới hạn AI. Vui lòng thử lại sau.");
      } else if (error.message?.includes('credits')) {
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
        idPhotoSkinTone
      );
      
      const link = document.createElement('a');
      link.href = processedImage;
      link.download = `id-photo-${idPhotoSize}-${Date.now()}.jpg`;
      link.click();
      toast.success("Ảnh thẻ đã được tải xuống!");
    } catch (error) {
      console.error('Error processing download:', error);
      toast.error("Không thể xử lý ảnh. Vui lòng thử lại.");
    }
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        <Header />
        
        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl">
            <div className="mb-8 animate-slide-up">
              <h1 className="text-4xl font-bold mb-2">{t('editor.title')}</h1>
              <p className="text-muted-foreground">{t('editor.description')}</p>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-4 mb-6 p-1 h-auto gap-2 bg-muted/50">
                <TabsTrigger 
                  value="remix" 
                  className="flex items-center gap-2 data-[state=active]:bg-[hsl(var(--feature-remix))] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[hsl(var(--feature-remix))]/30 transition-all hover:scale-105"
                >
                  <Copy className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('editor.tab.remix')}</span>
                </TabsTrigger>
                <TabsTrigger 
                  value="restoration" 
                  className="flex items-center gap-2 data-[state=active]:bg-[hsl(var(--feature-restoration))] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[hsl(var(--feature-restoration))]/30 transition-all hover:scale-105"
                >
                  <HistoryIcon className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('editor.tab.restoration')}</span>
                </TabsTrigger>
                <Button
                  onClick={() => navigate('/trends')}
                  className="flex items-center justify-center gap-2 bg-transparent hover:bg-muted text-foreground data-[state=active]:bg-[hsl(var(--feature-trends))] data-[state=active]:text-white transition-all hover:scale-105 h-10 px-3 rounded-md"
                >
                  <TrendingUp className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('editor.tab.trends')}</span>
                </Button>
                <TabsTrigger 
                  value="id-photo" 
                  className="flex items-center gap-2 data-[state=active]:bg-[hsl(var(--feature-id-photo))] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[hsl(var(--feature-id-photo))]/30 transition-all hover:scale-105"
                >
                  <ImageIcon2 className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('editor.tab.id_photo')}</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="remix" className="animate-fade-in">
                <div className="grid lg:grid-cols-[380px_1fr] gap-6">
                  <Card className="p-6 h-fit space-y-4">
                    <h2 className="font-semibold mb-4">{t('editor.remix.tools_title')}</h2>
              
              <input
                ref={fileInputRef}
                id="editor-file-input"
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="sr-only"
              />
              <label htmlFor="editor-file-input" className="w-full block">
                <Button className="w-full pointer-events-none" variant="outline" asChild>
                  <span className="cursor-pointer pointer-events-auto">
                    <Upload className="w-4 h-4 mr-2" />
                    {t('editor.remix.upload_image')}
                  </span>
                </Button>
              </label>
              
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Switch 
                    id="auto-analyze-upload" 
                    checked={autoAnalyzeOnUpload}
                    onCheckedChange={setAutoAnalyzeOnUpload}
                    disabled={isAnalyzingImage}
                  />
                  <Label htmlFor="auto-analyze-upload" className="text-sm cursor-pointer font-normal">
                    {t('editor.remix.auto_analyze')}
                  </Label>
                </div>
                {isAnalyzingImage && (
                  <span className="text-xs text-muted-foreground animate-pulse">{t('editor.remix.analyzing')}</span>
                )}
              </div>

              <div className="space-y-3">
                <Label htmlFor="custom-prompt">{t('editor.remix.custom_prompt_label')}</Label>
                <Textarea
                  id="custom-prompt"
                  placeholder={t('editor.remix.custom_prompt_placeholder')}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  className="min-h-[150px]"
                  disabled={isProcessing}
                />
              </div>

              <div className="space-y-3 pt-3 border-t border-border">
                <Label>{t('editor.remix.advanced_options')}</Label>
                
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="preserve-face" 
                      checked={enhanceOptions.preserveFace}
                      onCheckedChange={(checked) => 
                        setEnhanceOptions(prev => ({ ...prev, preserveFace: checked as boolean }))
                      }
                      disabled={isProcessing}
                    />
                    <div className="flex-1">
                      <Label htmlFor="preserve-face" className="text-sm font-medium cursor-pointer">
                        Giữ khuôn mặt gốc
                      </Label>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Giữ nguyên thông tin cơ bản khuôn mặt nhân vật ảnh gốc, chỉ sửa bối cảnh lại
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="replace-face" 
                      checked={enhanceOptions.replaceFace}
                      onCheckedChange={(checked) => 
                        setEnhanceOptions(prev => ({ ...prev, replaceFace: checked as boolean }))
                      }
                      disabled={isProcessing}
                    />
                    <div className="flex-1">
                      <Label htmlFor="replace-face" className="text-sm font-medium cursor-pointer">
                        Thay khuôn mặt
                      </Label>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Thay mặt nhân vật trong ảnh tham chiếu vào khuôn mặt nhân vật ảnh gốc, giữ hoặc sửa ít bối cảnh lại
                      </p>
                    </div>
                  </div>
                  {enhanceOptions.replaceFace && (
                    <>
                      <input
                        ref={faceInputRef}
                        id="face-input"
                        type="file"
                        accept="image/*"
                        onChange={handleFaceImageUpload}
                        className="sr-only"
                      />
                      <label htmlFor="face-input" className="w-full block">
                        <Button variant="outline" size="sm" className="w-full pointer-events-none" asChild>
                          <span className="cursor-pointer pointer-events-auto">
                            <Upload className="w-3 h-3 mr-2" />
                            {faceImage ? t('editor.remix.face_uploaded') : t('editor.remix.upload_face')}
                          </span>
                        </Button>
                      </label>
                      {faceImage && (
                        <div className="relative mt-2 p-2 border border-border rounded-lg bg-muted/50">
                          <div className="flex items-center gap-2">
                            <img 
                              src={faceImage} 
                              alt="Face preview" 
                              className="w-16 h-16 object-cover rounded border border-border"
                            />
                            <div className="flex-1">
                              <p className="text-xs font-medium">Ảnh tham chiếu khuôn mặt</p>
                              <p className="text-xs text-muted-foreground">Đã tải lên</p>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                setFaceImage(null);
                                if (faceInputRef.current) {
                                  faceInputRef.current.value = '';
                                }
                                toast.success("Đã xóa ảnh tham chiếu");
                              }}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="add-person" 
                      checked={enhanceOptions.addPerson}
                      onCheckedChange={(checked) => 
                        setEnhanceOptions(prev => ({ ...prev, addPerson: checked as boolean }))
                      }
                      disabled={isProcessing}
                    />
                    <div className="flex-1">
                      <Label htmlFor="add-person" className="text-sm font-medium cursor-pointer">
                        Thêm khuôn mặt
                      </Label>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Thêm mặt nhân vật trong ảnh tham chiếu vào đúng bối cảnh ảnh gốc một cách hợp lý, hòa hợp với bối cảnh
                      </p>
                    </div>
                  </div>
                  {enhanceOptions.addPerson && (
                    <>
                      <input
                        ref={personInputRef}
                        id="person-input"
                        type="file"
                        accept="image/*"
                        onChange={handlePersonImageUpload}
                        className="sr-only"
                      />
                      <label htmlFor="person-input" className="w-full block">
                        <Button variant="outline" size="sm" className="w-full pointer-events-none" asChild>
                          <span className="cursor-pointer pointer-events-auto">
                            <Upload className="w-3 h-3 mr-2" />
                            {personImage ? t('editor.remix.person_uploaded') : t('editor.remix.upload_person')}
                          </span>
                        </Button>
                      </label>
                      {personImage && (
                        <div className="relative mt-2 p-2 border border-border rounded-lg bg-muted/50">
                          <div className="flex items-center gap-2">
                            <img 
                              src={personImage} 
                              alt="Person preview" 
                              className="w-16 h-16 object-cover rounded border border-border"
                            />
                            <div className="flex-1">
                              <p className="text-xs font-medium">Ảnh tham chiếu nhân vật</p>
                              <p className="text-xs text-muted-foreground">Đã tải lên</p>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                setPersonImage(null);
                                if (personInputRef.current) {
                                  personInputRef.current.value = '';
                                }
                                toast.success("Đã xóa ảnh tham chiếu");
                              }}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                      <Textarea
                        placeholder={t('editor.remix.person_prompt')}
                        value={personPrompt}
                        onChange={(e) => setPersonPrompt(e.target.value)}
                        className="min-h-[60px] text-sm"
                        disabled={isProcessing}
                      />
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-border">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="w-full">
                      <Button 
                        className="w-full justify-start bg-gradient-primary" 
                        onClick={handleEnhance}
                        disabled={!selectedImage || isProcessing}
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        {isProcessing ? t('editor.remix.processing') : 'Xử lý'}
                      </Button>
                    </div>
                  </TooltipTrigger>
                  {(!selectedImage || isProcessing) && (
                    <TooltipContent>
                      <p>{!selectedImage ? t('editor.remix.upload_first') : t('editor.remix.processing')}</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              </div>
            </Card>

            <div className="space-y-4">
              {selectedImage && (
                <div className="grid md:grid-cols-2 gap-4">
                  <Card className="p-4">
                    <p className="text-sm font-medium text-muted-foreground mb-3">{t('editor.remix.original')}</p>
                    <img
                      src={selectedImage}
                      alt="Original"
                      className="w-full rounded-lg"
                    />
                  </Card>
                  
                  <Card className="p-4">
                    <p className="text-sm font-medium text-primary mb-3">{t('editor.remix.enhanced')}</p>
                    {processedImage ? (
                      <div className="space-y-3">
                        <img
                          src={processedImage}
                          alt="Processed"
                          className="w-full rounded-lg animate-fade-in"
                        />
                        <div className="flex gap-2">
                          <Button 
                            className="flex-1" 
                            onClick={handleDownload}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            Tải về
                          </Button>
                          <Button 
                            variant="outline"
                            className="flex-1" 
                            onClick={() => {
                              setProcessedImage(null);
                              toast.info("Sửa prompt và nhấn Xử lý để tạo lại ảnh");
                            }}
                          >
                            <Wand2 className="w-4 h-4 mr-2" />
                            Tạo lại
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                        {isProcessing ? (
                          <div className="w-full h-full p-4 space-y-4 animate-fade-in">
                            <Skeleton className="w-full h-full rounded-lg" />
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="text-center px-8 w-full max-w-xs">
                                <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                                <p className="text-sm font-medium text-foreground mb-2">{t('editor.remix.ai_processing')}</p>
                                <Progress value={progress} className="mb-2" />
                                <p className="text-xs text-muted-foreground">{Math.round(progress)}% {t('editor.remix.complete')}</p>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-center text-muted-foreground">
                            <Wand2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                            <p className="text-sm">{t('editor.remix.click_enhance')}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                </div>
              )}
              
              {!selectedImage && (
                <Card className="p-8 min-h-[500px] flex items-center justify-center bg-gradient-card">
                  <div className="text-center space-y-4">
                    <Upload className="w-16 h-16 mx-auto text-muted-foreground/50" />
                    <div>
                      <p className="text-lg font-medium text-muted-foreground">{t('editor.remix.no_image')}</p>
                      <p className="text-sm text-muted-foreground/70">{t('editor.remix.upload_to_start')}</p>
                    </div>
                  </div>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

            <TabsContent value="mimic">
              <div className="space-y-6">
                {/* Header */}
                <div>
                  <h2 className="text-2xl font-bold">Remix phong cách</h2>
                  <p className="text-sm text-muted-foreground">Kết hợp và điều chỉnh phong cách nghệ thuật</p>
                </div>

                <div className="grid lg:grid-cols-[380px_1fr] gap-6">
                  <Card className="p-6 h-fit space-y-4">
                    <h2 className="font-semibold mb-4">Remix phong cách</h2>
                    <p className="text-sm text-muted-foreground mb-4">
                      Tải lên ảnh gốc và ảnh tham chiếu, sau đó chọn phong cách từ thư viện hoặc mô tả chi tiết.
                    </p>

                    {/* Upload Original Image */}
                    <div className="space-y-3">
                      <Label>Ảnh gốc (Base)</Label>
                      <input
                        ref={baseImageRef}
                        id="base-image-input"
                        type="file"
                        accept="image/*"
                        onChange={handleBaseImageUpload}
                        className="sr-only"
                      />
                      <label htmlFor="base-image-input" className="w-full block">
                        <Button className="w-full pointer-events-none" variant="outline" asChild>
                          <span className="cursor-pointer pointer-events-auto">
                            <Upload className="w-4 h-4 mr-2" />
                            {baseImage ? "✓ Đã tải ảnh gốc" : "Tải ảnh gốc"}
                          </span>
                        </Button>
                      </label>
                      {baseImage && (
                        <div className="mt-2 border rounded-lg overflow-hidden">
                          <img src={baseImage} alt="Base" className="w-full h-32 object-cover" />
                        </div>
                      )}
                    </div>

                    {/* Upload Reference Image */}
                    <div className="space-y-3">
                      <Label>Ảnh tham chiếu (tùy chọn)</Label>
                      <p className="text-xs text-muted-foreground">
                        {selectedStylePreset 
                          ? "Đã chọn phong cách từ thư viện" 
                          : "Tải ảnh riêng nếu không dùng phong cách có sẵn"}
                      </p>
                      <input
                        ref={referenceImageRef}
                        id="reference-image-input"
                        type="file"
                        accept="image/*"
                        onChange={handleReferenceImageUpload}
                        className="sr-only"
                      />
                      <label htmlFor="reference-image-input" className="w-full block">
                        <Button className="w-full pointer-events-none" variant="outline" asChild>
                          <span className="cursor-pointer pointer-events-auto">
                            <Upload className="w-4 h-4 mr-2" />
                            {referenceImage && !selectedStylePreset ? "✓ Đã tải ảnh tham chiếu" : "Tải ảnh tham chiếu"}
                          </span>
                        </Button>
                      </label>
                      {referenceImage && !selectedStylePreset && (
                        <div className="mt-2 border rounded-lg overflow-hidden">
                          <img src={referenceImage} alt="Reference" className="w-full h-32 object-cover" />
                        </div>
                      )}
                    </div>

                    {/* Style Presets Library */}
                    <div className="space-y-3 pt-3 border-t border-border">
                      <div className="flex items-center justify-between">
                        <Label>Thư viện phong cách</Label>
                        <AddCustomStyleDialog onStyleAdded={loadCustomStyles} />
                      </div>
                      
                      {/* Custom Styles */}
                      {customStylePresets.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground">
                            Phong cách của bạn ({customStylePresets.length})
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            {customStylePresets.map((preset) => (
                              <Card
                                key={preset.id}
                                className={`cursor-pointer transition-all hover:shadow-md overflow-hidden group relative ${
                                  selectedStylePreset === preset.id
                                    ? 'ring-2 ring-primary shadow-md bg-primary/5'
                                    : 'hover:ring-1 hover:ring-border'
                                }`}
                              >
                                <div 
                                  className="aspect-square relative"
                                  onClick={() => handleSelectStylePreset(preset)}
                                >
                                  <img 
                                    src={preset.imageUrl} 
                                    alt={preset.name}
                                    className="w-full h-full object-cover"
                                  />
                                  {selectedStylePreset === preset.id && (
                                    <div className="absolute top-2 left-2">
                                      <Sparkles className="w-4 h-4 text-white drop-shadow-lg" />
                                    </div>
                                  )}
                                  <Button
                                    size="icon"
                                    variant="destructive"
                                    className="absolute top-2 right-2 w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteCustomStyle(preset.id);
                                    }}
                                  >
                                    <X className="w-3 h-3" />
                                  </Button>
                                </div>
                                <div className="p-2" onClick={() => handleSelectStylePreset(preset)}>
                                  <p className="text-xs font-medium truncate">{preset.name}</p>
                                  {preset.description && (
                                    <p className="text-[10px] text-muted-foreground line-clamp-1">
                                      {preset.description}
                                    </p>
                                  )}
                                </div>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {/* Built-in Presets */}
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          Phong cách có sẵn (8 phong cách)
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {stylePresets.map((preset) => (
                            <Card
                              key={preset.id}
                              className={`cursor-pointer transition-all hover:shadow-md p-3 ${
                                selectedStylePreset === preset.id
                                  ? 'ring-2 ring-primary shadow-md bg-primary/5'
                                  : 'hover:ring-1 hover:ring-border'
                              }`}
                              onClick={() => handleSelectStylePreset(preset)}
                            >
                              <div className="flex items-start gap-2">
                                {selectedStylePreset === preset.id && (
                                  <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{preset.name}</p>
                                  <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                                    {preset.description}
                                  </p>
                                </div>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Style Description */}
                    <div className="space-y-3 pt-3 border-t border-border">
                      <Label htmlFor="mimic-prompt">Mô tả phong cách (tùy chọn)</Label>
                      <Textarea
                        id="mimic-prompt"
                        placeholder="VD: phong cách anime Ghibli, màu pastel nhẹ nhàng, ánh sáng vàng ấm..."
                        value={mimicPrompt}
                        onChange={(e) => setMimicPrompt(e.target.value)}
                        className="min-h-[80px]"
                        disabled={isProcessing}
                      />
                      <p className="text-xs text-muted-foreground">
                        Mô tả chi tiết phong cách, trend, hoặc hiệu ứng bạn muốn áp dụng
                      </p>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-border">
                      <div className="flex justify-between items-center">
                        <Label>Cường độ phong cách</Label>
                        <span className="text-sm font-bold text-primary">{styleIntensity}%</span>
                      </div>
                      <Slider
                        value={[styleIntensity]}
                        onValueChange={(values) => setStyleIntensity(values[0])}
                        max={100}
                        min={0}
                        step={5}
                        disabled={isProcessing}
                        className="cursor-pointer"
                      />
                      <p className="text-xs text-muted-foreground">
                        Điều chỉnh mức độ áp dụng phong cách (0% = giữ nguyên, 100% = áp dụng hoàn toàn)
                      </p>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-border">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="w-full">
                            <Button 
                              className="w-full justify-start bg-gradient-primary" 
                              onClick={handleMimicStyle}
                              disabled={!baseImage || !referenceImage || isProcessing}
                            >
                              <Copy className="w-4 h-4 mr-2" />
                              {isProcessing ? 'Đang xử lý...' : 'Remix phong cách'}
                            </Button>
                          </div>
                        </TooltipTrigger>
                        {(!baseImage || !referenceImage || isProcessing) && (
                          <TooltipContent>
                            <p>
                              {!baseImage || !referenceImage 
                                ? "Vui lòng tải lên cả 2 ảnh" 
                                : "Đang xử lý..."}
                            </p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </div>

                    <div className="pt-3 border-t border-border space-y-2">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="w-full">
                            <Button 
                              className="w-full" 
                              onClick={handleDownloadMimic}
                              disabled={!mimicResult}
                            >
                              <Download className="w-4 h-4 mr-2" />
                              Tải xuống
                            </Button>
                          </div>
                        </TooltipTrigger>
                        {!mimicResult && (
                          <TooltipContent>
                            <p>Chưa có ảnh kết quả</p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </div>
                  </Card>

                <div className="space-y-4">
                  {(baseImage || referenceImage) && (
                    <div className="grid md:grid-cols-3 gap-4">
                      <Card className="p-4">
                        <p className="text-sm font-medium text-muted-foreground mb-3">Ảnh gốc</p>
                        {baseImage ? (
                          <img src={baseImage} alt="Base" className="w-full rounded-lg" />
                        ) : (
                          <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                            <p className="text-xs text-muted-foreground">Chưa có</p>
                          </div>
                        )}
                      </Card>

                      <Card className="p-4">
                        <p className="text-sm font-medium text-muted-foreground mb-3">Ảnh tham chiếu</p>
                        {referenceImage ? (
                          <img src={referenceImage} alt="Reference" className="w-full rounded-lg" />
                        ) : (
                          <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                            <p className="text-xs text-muted-foreground">Chưa có</p>
                          </div>
                        )}
                      </Card>
                      
                      <Card className="p-4">
                        <p className="text-sm font-medium text-primary mb-3">Kết quả</p>
                        {mimicResult ? (
                          <img src={mimicResult} alt="Result" className="w-full rounded-lg animate-fade-in" />
                        ) : (
                          <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border">
                            {isProcessing ? (
                              <div className="w-full h-full p-4 space-y-4 animate-fade-in">
                                <Skeleton className="w-full h-full rounded-lg" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <div className="text-center px-8 w-full max-w-xs">
                                    <Copy className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                                    <p className="text-sm font-medium text-foreground mb-2">Đang remix...</p>
                                    <Progress value={progress} className="mb-2" />
                                    <p className="text-xs text-muted-foreground">{Math.round(progress)}% hoàn thành</p>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="text-center text-muted-foreground">
                                <Wand2 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                <p className="text-sm">Chờ xử lý</p>
                              </div>
                            )}
                          </div>
                        )}
                      </Card>
                    </div>
                  )}
                  
                  {!baseImage && !referenceImage && (
                    <Card className="p-8 min-h-[500px] flex items-center justify-center bg-gradient-card">
                      <div className="text-center space-y-4">
                        <Copy className="w-16 h-16 mx-auto text-muted-foreground/50" />
                        <div>
                          <p className="text-lg font-medium text-muted-foreground">Chưa có ảnh</p>
                          <p className="text-sm text-muted-foreground/70">Tải lên 2 ảnh để bắt đầu</p>
                        </div>
                      </div>
                    </Card>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="restoration" className="animate-fade-in">
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">{t('editor.restoration.title', 'Phục hồi ảnh cũ')}</h2>
                <p className="text-sm text-muted-foreground">{t('editor.restoration.description', 'Khôi phục và làm mới ảnh cũ, hư hỏng với AI')}</p>
              </div>
              <RestorationFeature />
            </div>
          </TabsContent>

          <TabsContent value="trends" className="animate-fade-in">
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">{t('editor.trends.title', 'Ảnh theo trend')}</h2>
                <p className="text-sm text-muted-foreground">{t('editor.trends.description', 'Áp dụng các phong cách ảnh hot nhất hiện nay')}</p>
              </div>
              
              <input
                ref={trendsFileInputRef}
                id="trends-file-input"
                type="file"
                accept="image/*"
                onChange={handleTrendsImageUpload}
                className="sr-only"
              />
              
              {!trendsUploadedImage || trendsProcessedImage ? (
                <Card className="mb-8 p-8 text-center bg-gradient-card border-2 border-dashed border-primary/30 animate-slide-up">
                  <Upload className="w-12 h-12 mx-auto mb-4 text-primary" />
                  <h2 className="text-2xl font-bold mb-2">{t('trends.upload.title', 'Tải ảnh lên')}</h2>
                  <p className="text-muted-foreground mb-6">
                    {trendsUploadedImage ? t('trends.upload.uploaded', '✓ Ảnh đã tải lên! Chọn phong cách bên dưới để áp dụng.') : t('trends.upload.description', 'Tải ảnh của bạn lên và chọn phong cách yêu thích')}
                  </p>
                  <label htmlFor="trends-file-input">
                    <Button size="lg" className="bg-cta hover:bg-cta/90 pointer-events-none" asChild>
                      <span className="cursor-pointer pointer-events-auto">
                        <Upload className="w-5 h-5 mr-2" />
                        {trendsUploadedImage ? t('trends.upload.change', 'Đổi ảnh') : t('trends.upload.button', 'Tải ảnh lên')}
                      </span>
                    </Button>
                  </label>
                  {trendsUploadedImage && !trendsProcessedImage && (
                    <div className="mt-6">
                      <img 
                        src={trendsUploadedImage} 
                        alt="Uploaded preview" 
                        className="max-h-48 mx-auto rounded-lg border-2 border-primary/20"
                      />
                    </div>
                  )}
                </Card>
              ) : null}

              {trendsProcessedImage && trendsUploadedImage && (
                <Card className="mb-8 p-8 bg-gradient-card animate-fade-in">
                  <h2 className="text-2xl font-bold mb-6 text-center">Kết quả - Kéo thanh để so sánh</h2>
                  <div className="mb-6">
                    <ImageComparisonSlider
                      beforeImage={trendsUploadedImage}
                      afterImage={trendsProcessedImage}
                      beforeLabel="Ảnh gốc"
                      afterLabel="Đã xử lý"
                    />
                  </div>
                  <div className="flex flex-wrap gap-3 justify-center">
                    <Button 
                      onClick={() => {
                        const link = document.createElement("a");
                        link.href = trendsProcessedImage;
                        link.download = `pegasus-style-${Date.now()}.png`;
                        link.click();
                        toast.success("Đã tải ảnh về!");
                      }}
                      className="bg-gradient-primary"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Tải về
                    </Button>
                    <Button 
                      onClick={() => handleApplyTrendStyle(trendsSelectedStyle || "Custom Style", trendsLastUsedPrompt)}
                      disabled={trendsProcessing}
                      variant="outline"
                    >
                      <Sparkles className="w-4 h-4 mr-2" />
                      Tạo lại
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={() => {
                        setTrendsProcessedImage(null);
                        setTrendsLastUsedPrompt("");
                      }}
                    >
                      Chọn phong cách khác
                    </Button>
                  </div>
                </Card>
              )}

              {!trendsProcessedImage && (
                <Tabs defaultValue="presets" className="mt-6">
                  <TabsList className="grid w-full max-w-3xl mx-auto grid-cols-3">
                    <TabsTrigger value="presets">
                      <Sparkles className="w-4 h-4 mr-2" />
                      Có sẵn
                    </TabsTrigger>
                    <TabsTrigger value="custom">
                      <Wand2 className="w-4 h-4 mr-2" />
                      Tùy chỉnh
                    </TabsTrigger>
                    <TabsTrigger value="creative">
                      <TrendingUp className="w-4 h-4 mr-2" />
                      Sáng tạo
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="presets" className="mt-6">
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {loadingTrends ? (
                        Array(6).fill(0).map((_, i) => (
                          <Card key={i} className="p-6 animate-pulse">
                            <div className="h-24 bg-muted rounded mb-4" />
                            <div className="h-4 bg-muted rounded mb-2" />
                            <div className="h-3 bg-muted rounded" />
                          </Card>
                        ))
                      ) : (
                        trends.map((trend, index) => (
                          <Card
                            key={trend.id}
                            className="group border-border hover:border-primary/50 transition-all duration-300 hover:shadow-lg animate-slide-up p-6"
                            style={{ animationDelay: `${index * 100}ms` }}
                          >
                            {trendsProcessing && trendsSelectedStyle === trend.title ? (
                              <ProcessingProgress isProcessing={true} onProgressUpdate={setTrendsProgress} />
                            ) : (
                              <>
                                {trend.preview_image_url && (
                                  <div className="mb-4 overflow-hidden rounded-lg">
                                    <img 
                                      src={trend.preview_image_url} 
                                      alt={trend.title}
                                      className="w-full h-40 object-cover transition-transform duration-300 group-hover:scale-105"
                                    />
                                  </div>
                                )}
                                <div className="flex items-start justify-between mb-3">
                                  <div>
                                    <Badge className="mb-2 bg-primary/90 text-primary-foreground">
                                      {trend.tag}
                                    </Badge>
                                    <h3 className="font-bold text-lg mb-2">{trend.title}</h3>
                                  </div>
                                </div>
                                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{trend.description}</p>
                                
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button 
                                      size="sm" 
                                      className="w-full bg-gradient-primary hover:opacity-90"
                                      onClick={() => handleApplyTrendStyle(trend.title, trend.base_prompt)}
                                      disabled={trendsProcessing || !trendsUploadedImage}
                                    >
                                      <Sparkles className="w-4 h-4 mr-2" />
                                      {t('trends.apply_button')}
                                    </Button>
                                  </TooltipTrigger>
                                  {(!trendsUploadedImage || trendsProcessing) && (
                                    <TooltipContent>
                                      <p>{!trendsUploadedImage ? t('trends.tooltip.upload_first') : t('trends.custom.processing')}</p>
                                    </TooltipContent>
                                  )}
                                </Tooltip>
                              </>
                            )}
                          </Card>
                        ))
                      )}
                    </div>
                  </TabsContent>

                  <TabsContent value="custom" className="mt-6">
                    {trendsProcessedImage && trendsUploadedImage && (
                      <Card className="mb-6 p-6 bg-gradient-card">
                        <h2 className="text-xl font-bold mb-4 text-center">Kết quả xử lý - Kéo thanh để so sánh</h2>
                        <div className="mb-6">
                          <ImageComparisonSlider
                            beforeImage={trendsUploadedImage}
                            afterImage={trendsProcessedImage}
                            beforeLabel="Ảnh gốc"
                            afterLabel="Đã xử lý"
                          />
                        </div>
                        <div className="flex flex-wrap gap-3 justify-center">
                          <Button 
                            onClick={() => {
                              const link = document.createElement('a');
                              link.href = trendsProcessedImage;
                              link.download = `custom-style-${Date.now()}.png`;
                              link.click();
                            }}
                            className="bg-gradient-primary"
                          >
                            <Upload className="w-4 h-4 mr-2" />
                            Tải về ảnh đã xử lý
                          </Button>
                          <Button 
                            onClick={() => handleApplyCustomTrendStyle()}
                            disabled={trendsProcessing}
                            variant="outline"
                          >
                            <Sparkles className="w-4 h-4 mr-2" />
                            Tạo lại với prompt mới
                          </Button>
                          <Button 
                            variant="outline"
                            onClick={() => {
                              setTrendsProcessedImage(null);
                              setTrendsLastUsedPrompt("");
                            }}
                          >
                            Đóng kết quả
                          </Button>
                        </div>
                      </Card>
                    )}

                    <div className="grid lg:grid-cols-2 gap-6">
                      <Card className="p-6">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-2">
                            <ImageIcon2 className="w-5 h-5 text-primary" />
                            <h3 className="text-lg font-bold">Ảnh tham chiếu phong cách</h3>
                          </div>
                          <div className="flex items-center gap-2">
                            <Switch 
                              id="auto-analyze-trends" 
                              checked={trendsAutoAnalyze}
                              onCheckedChange={setTrendsAutoAnalyze}
                            />
                            <Label htmlFor="auto-analyze-trends" className="text-sm cursor-pointer">
                              Tự động phân tích
                            </Label>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-4">
                          {trendsAutoAnalyze 
                            ? "Tự động phân tích và tạo prompt AI khi tải ảnh lên"
                            : "Tải ảnh lên, sau đó nhấn nút để phân tích thủ công"}
                        </p>
                        
                        <input
                          id="trends-reference-input"
                          type="file"
                          accept="image/*"
                          onChange={handleTrendsReferenceImageUpload}
                          className="sr-only"
                          disabled={trendsIsAnalyzing}
                        />
                        <label htmlFor="trends-reference-input">
                          <Button 
                            variant="outline" 
                            className="w-full mb-4 pointer-events-none" 
                            disabled={trendsIsAnalyzing}
                            asChild
                          >
                            <span className="cursor-pointer pointer-events-auto">
                              <Upload className="w-4 h-4 mr-2" />
                              {trendsIsAnalyzing ? "Đang phân tích..." : (trendsReferenceImage ? "Đổi ảnh tham chiếu" : "Tải ảnh tham chiếu")}
                            </span>
                          </Button>
                        </label>

                        {trendsIsAnalyzing && (
                          <div className="mb-4 p-4 bg-primary/10 border border-primary/30 rounded-lg animate-pulse">
                            <div className="flex items-center gap-3">
                              <Wand2 className="w-5 h-5 text-primary animate-spin" />
                              <div>
                                <p className="font-medium text-sm">Đang phân tích phong cách ảnh...</p>
                                <p className="text-xs text-muted-foreground">AI đang tạo prompt chi tiết</p>
                              </div>
                            </div>
                          </div>
                        )}

                        {trendsReferenceImage && !trendsIsAnalyzing && (
                          <div className="mb-4 space-y-3">
                            <img 
                              src={trendsReferenceImage} 
                              alt="Reference" 
                              className="w-full rounded-lg border-2 border-border"
                            />
                            {trendsAnalyzedPrompt && (
                              <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                                <div className="flex items-center gap-2 mb-1">
                                  <Badge variant="outline" className="bg-green-500/20 text-green-700 border-green-500/30">
                                    ✓ Đã phân tích
                                  </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  Prompt AI đã được tạo tự động từ ảnh này
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        {!trendsAutoAnalyze && trendsReferenceImage && !trendsIsAnalyzing && (
                          <Button 
                            onClick={handleAnalyzeTrendsImage} 
                            disabled={!trendsReferenceImage || trendsIsAnalyzing}
                            className="w-full bg-gradient-primary"
                          >
                            <Wand2 className="w-4 h-4 mr-2" />
                            {trendsIsAnalyzing ? "Đang phân tích..." : "Phân tích phong cách"}
                          </Button>
                        )}

                        {trendsReferenceImage && trendsAnalyzedPrompt && !trendsIsAnalyzing && (
                          <Button 
                            onClick={handleAnalyzeTrendsImage}
                            variant="outline"
                            className="w-full mt-2"
                            disabled={trendsIsAnalyzing}
                          >
                            <Wand2 className="w-4 h-4 mr-2" />
                            Phân tích lại
                          </Button>
                        )}
                      </Card>

                      <Card className="p-6">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-lg font-bold flex items-center gap-2">
                            <Wand2 className="w-5 h-5 text-primary" />
                            Prompt AI
                          </h3>
                          {trendsAnalyzedPrompt && (
                            <Badge className="bg-primary/20 text-primary border-primary/30">
                              AI Generated
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mb-4">
                          Prompt sẽ được tạo tự động khi phân tích ảnh, hoặc bạn có thể tự nhập/chỉnh sửa
                        </p>

                        <Textarea
                          value={trendsCustomPrompt}
                          onChange={(e) => setTrendsCustomPrompt(e.target.value)}
                          placeholder="Prompt sẽ tự động xuất hiện sau khi phân tích ảnh tham chiếu, hoặc bạn có thể nhập thủ công..."
                          rows={10}
                          className="mb-4 font-mono text-sm"
                          disabled={trendsIsAnalyzing}
                        />

                        {trendsCustomPrompt && (
                          <div className="mb-4 p-3 bg-accent/10 border border-accent/30 rounded-lg">
                            <p className="text-xs font-medium mb-1">Độ dài prompt: {trendsCustomPrompt.length} ký tự</p>
                            <p className="text-xs text-muted-foreground">
                              Prompt chi tiết hơn sẽ cho kết quả tốt hơn
                            </p>
                          </div>
                        )}

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button 
                              onClick={handleApplyCustomTrendStyle}
                              disabled={(!trendsUploadedImage && !trendsReferenceImage) || !trendsCustomPrompt.trim() || trendsProcessing || trendsIsAnalyzing}
                              className="w-full bg-gradient-primary"
                            >
                              <Sparkles className="w-4 h-4 mr-2" />
                              Áp dụng phong cách
                            </Button>
                          </TooltipTrigger>
                          {(!trendsUploadedImage && !trendsReferenceImage || !trendsCustomPrompt.trim() || trendsProcessing) && (
                            <TooltipContent>
                              <p>
                                {!trendsUploadedImage && !trendsReferenceImage ? "Vui lòng tải ảnh lên" : 
                                !trendsCustomPrompt.trim() ? "Vui lòng nhập prompt" : 
                                "Đang xử lý..."}
                              </p>
                            </TooltipContent>
                          )}
                        </Tooltip>
                      </Card>
                    </div>
                  </TabsContent>

                  <TabsContent value="creative" className="mt-6">
                    <CreativeStylesLibrary onStyleSelect={handleCreativeStyleSelect} />
                  </TabsContent>
                </Tabs>
              )}

              <Dialog open={trendsQuotaDialogOpen} onOpenChange={setTrendsQuotaDialogOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Thông báo</DialogTitle>
                    <DialogDescription>
                      Đã hết quota hôm nay. Hãy mua thêm quota hoặc nâng cấp Premium!
                    </DialogDescription>
                  </DialogHeader>
                </DialogContent>
              </Dialog>
            </div>
          </TabsContent>

          <TabsContent value="id-photo" className="animate-fade-in">
            <div className="grid lg:grid-cols-[380px_1fr] gap-6">
              <Card className="p-6 h-fit space-y-4">
                <h2 className="font-semibold mb-2">{t('id_photo.title')}</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  {t('id_photo.description')}
                </p>

                {/* Step 1: Upload Image */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="default" className="h-6 w-6 rounded-full p-0 flex items-center justify-center">1</Badge>
                    <Label className="font-semibold">{t('id_photo.upload.title')}</Label>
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
                    <Button className="w-full pointer-events-none" variant="outline" asChild>
                      <span className="cursor-pointer pointer-events-auto">
                        <Upload className="w-4 h-4 mr-2" />
                        {idPhotoImage ? `✓ ${t('id_photo.upload.button')}` : t('id_photo.upload.button')}
                      </span>
                    </Button>
                  </label>
                </div>

                {/* Step 2: Select Background */}
                {idPhotoGender && (
                  <div className="space-y-3 pt-3 border-t border-border animate-fade-in">
                    <div className="flex items-center gap-2">
                      <Badge variant="default" className="h-6 w-6 rounded-full p-0 flex items-center justify-center">2</Badge>
                      <Label className="font-semibold">{t('id_photo.background.title')}</Label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant={idPhotoBackground === 'blue' ? 'default' : 'outline'}
                        onClick={() => setIdPhotoBackground('blue')}
                        disabled={isProcessing}
                      >
                        🔵 {t('id_photo.background.blue')}
                      </Button>
                      <Button
                        variant={idPhotoBackground === 'white' ? 'default' : 'outline'}
                        onClick={() => setIdPhotoBackground('white')}
                        disabled={isProcessing}
                      >
                        ⚪ {t('id_photo.background.white')}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Step 3: Select Attire Type and Preview */}
                {idPhotoGender && (
                  <div className="space-y-3 pt-3 border-t border-border animate-fade-in">
                    <div className="flex items-center gap-2">
                      <Badge variant="default" className="h-6 w-6 rounded-full p-0 flex items-center justify-center">3</Badge>
                      <Label className="font-semibold">{t('id_photo.attire.title')}</Label>
                    </div>
                    
                    {idPhotoGender === 'male' ? (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            variant={idPhotoAttire.startsWith('vest') ? 'default' : 'outline'}
                            className="w-full"
                            onClick={() => setIdPhotoAttire('vest-black-formal')}
                            disabled={isProcessing}
                          >
                            Vest
                          </Button>
                          <Button
                            variant={idPhotoAttire.startsWith('shirt') ? 'default' : 'outline'}
                            className="w-full"
                            onClick={() => setIdPhotoAttire('shirt-white-classic')}
                            disabled={isProcessing}
                          >
                            Sơ mi
                          </Button>
                        </div>
                        
                        {/* Vest Variants */}
                        {idPhotoAttire.startsWith('vest') && (
                          <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'vest-black-formal' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('vest-black-formal')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-slate-800 to-slate-900 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-white px-1">
                                  Vest đen<br/>Cà vạt xanh
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Trang trọng</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'vest-navy-business' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('vest-navy-business')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-blue-900 to-blue-950 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-white px-1">
                                  Vest navy<br/>Cà vạt sọc
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Công sở</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'vest-gray-executive' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('vest-gray-executive')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-gray-600 to-gray-800 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-white px-1">
                                  Vest xám<br/>Lịch lãm
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Sang trọng</p>
                            </div>
                          </div>
                        )}
                        
                        {/* Shirt Variants */}
                        {idPhotoAttire.startsWith('shirt') && (
                          <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'shirt-white-classic' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('shirt-white-classic')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-100 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-gray-700 px-1">
                                  Sơ mi trắng<br/>Cổ điển
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Cổ điển</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'shirt-white-modern' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('shirt-white-modern')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-50 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-gray-700 px-1">
                                  Sơ mi trắng<br/>Hiện đại
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Hiện đại</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'shirt-light-blue' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('shirt-light-blue')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-blue-100 to-blue-200 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-blue-900 px-1">
                                  Sơ mi xanh<br/>Nhạt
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
                            variant={idPhotoAttire.startsWith('ao-dai') ? 'default' : 'outline'}
                            className="w-full text-xs"
                            onClick={() => setIdPhotoAttire('ao-dai-red')}
                            disabled={isProcessing}
                          >
                            Áo dài
                          </Button>
                          <Button
                            variant={idPhotoAttire.startsWith('female-vest') ? 'default' : 'outline'}
                            className="w-full text-xs"
                            onClick={() => setIdPhotoAttire('female-vest-black')}
                            disabled={isProcessing}
                          >
                            Vest
                          </Button>
                          <Button
                            variant={idPhotoAttire.startsWith('shirt') ? 'default' : 'outline'}
                            className="w-full text-xs"
                            onClick={() => setIdPhotoAttire('shirt-white-classic')}
                            disabled={isProcessing}
                          >
                            Sơ mi
                          </Button>
                        </div>
                        
                        {/* Áo dài Variants */}
                        {idPhotoAttire.startsWith('ao-dai') && (
                          <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'ao-dai-red' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('ao-dai-red')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-red-500 to-red-700 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-white px-1">
                                  Áo dài<br/>Đỏ
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Áo dài đỏ</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'ao-dai-white' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('ao-dai-white')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-100 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-gray-700 px-1">
                                  Áo dài<br/>Trắng
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Áo dài trắng</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'ao-dai-blue' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('ao-dai-blue')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-blue-600 to-blue-800 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-white px-1">
                                  Áo dài<br/>Xanh
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Áo dài xanh</p>
                            </div>
                          </div>
                        )}
                        
                        {/* Female Vest Variants */}
                        {idPhotoAttire.startsWith('female-vest') && (
                          <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'female-vest-black' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('female-vest-black')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-slate-800 to-slate-900 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-white px-1">
                                  Vest đen<br/>Blouse
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Công sở</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'female-vest-navy' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('female-vest-navy')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-blue-900 to-blue-950 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-white px-1">
                                  Vest navy<br/>Blouse
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Chuyên nghiệp</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'female-vest-gray' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('female-vest-gray')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-gray-600 to-gray-800 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-white px-1">
                                  Vest xám<br/>Lịch sự
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Lịch sự</p>
                            </div>
                          </div>
                        )}
                        
                        {/* Female Shirt Variants */}
                        {idPhotoAttire.startsWith('shirt') && (
                          <div className="grid grid-cols-3 gap-2 mt-2 animate-fade-in">
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'shirt-white-classic' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('shirt-white-classic')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-100 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-gray-700 px-1">
                                  Sơ mi trắng<br/>Cổ điển
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Cổ điển</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'shirt-white-modern' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('shirt-white-modern')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-white to-gray-50 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-gray-700 px-1">
                                  Sơ mi trắng<br/>Hiện đại
                                </div>
                              </div>
                              <p className="text-[9px] text-center font-medium">Hiện đại</p>
                            </div>
                            <div className={`p-2 rounded border-2 cursor-pointer transition-all ${idPhotoAttire === 'shirt-light-blue' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                                 onClick={() => setIdPhotoAttire('shirt-light-blue')}>
                              <div className="aspect-[3/4] bg-gradient-to-b from-blue-100 to-blue-200 rounded flex items-center justify-center mb-1">
                                <div className="text-center text-[7px] text-blue-900 px-1">
                                  Sơ mi xanh<br/>Nhạt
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
                      <Label>{t('id_photo.size.title')}</Label>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant={idPhotoSize === '3x4' ? 'default' : 'outline'}
                          onClick={() => setIdPhotoSize('3x4')}
                          disabled={isProcessing}
                        >
                          {t('id_photo.size.3x4')}
                        </Button>
                        <Button
                          variant={idPhotoSize === '4x6' ? 'default' : 'outline'}
                          onClick={() => setIdPhotoSize('4x6')}
                          disabled={isProcessing}
                        >
                          {t('id_photo.size.4x6')}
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
                        {isProcessing ? t('editor.process.reprocess') : t('id_photo.button.generate')}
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
                          🔄 {t('id_photo.button.regenerate')}
                        </Button>
                      )}
                    </div>
                  </>
                )}


                {/* Image Adjustments */}
                {idPhotoResult && (
                  <div className="space-y-4 pt-3 border-t border-border animate-fade-in">
                    <Label className="font-semibold">{t('id_photo.adjustment.title')}</Label>
                    
                    <div className="space-y-3">
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <Label htmlFor="brightness" className="text-xs">{t('id_photo.adjustment.brightness')}</Label>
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
                        {t('restoration.button.upload_new', 'Reset')}
                      </Button>
                    </div>

                    <div className="pt-2">
                      <Button 
                        className="w-full" 
                        onClick={handleDownloadIdPhoto}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        {t('id_photo.button.download')}
                      </Button>
                    </div>
                  </div>
                )}
              </Card>

              <div className="space-y-4">
                {idPhotoImage && (
                  <div className="grid md:grid-cols-2 gap-4">
                    <Card className="p-4">
                      <p className="text-sm font-medium text-muted-foreground mb-3">{t('restoration.comparison.original')}</p>
                      <img
                        src={idPhotoImage}
                        alt="Original"
                        className="w-full rounded-lg"
                      />
                    </Card>
                    
                    <Card className="p-4">
                      <p className="text-sm font-medium text-primary mb-3">{t('id_photo.result.title')}</p>
                      {idPhotoResult ? (
                        <div className="space-y-3">
                          <img
                            src={idPhotoResult}
                            alt="ID Photo"
                            className="w-full rounded-lg animate-fade-in"
                          />
                          <Button 
                            className="w-full" 
                            onClick={handleDownloadIdPhoto}
                          >
                            <Download className="w-4 h-4 mr-2" />
                            {t('id_photo.button.download')}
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
                                  <p className="text-xs text-muted-foreground">{Math.round(progress)}% hoàn thành</p>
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
                      {t('id_photo.history.title')} ({idPhotoHistory.length})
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
                            <img 
                              src={item.imageUrl} 
                              alt="History" 
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="mt-2 text-xs text-muted-foreground text-center">
                            {item.gender === 'male' ? '👔' : '👗'} {item.background === 'blue' ? '🔵' : '⚪'}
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
                        <p className="text-lg font-medium text-muted-foreground">{t('id_photo.title')}</p>
                        <p className="text-sm text-muted-foreground/70">{t('id_photo.upload.description')}</p>
                      </div>
                    </div>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>
          </Tabs>
          </div>
        </main>
        <Dialog open={quotaDialogOpen} onOpenChange={setQuotaDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('editor.quota_dialog.title')}</DialogTitle>
              <DialogDescription>
                {t('editor.quota_dialog.description')}
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
