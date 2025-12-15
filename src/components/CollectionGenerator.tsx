import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Wand2, Loader2, Download, X, Upload, Image as ImageIcon, Save, Share2, Edit, FolderOpen, Zap, FileDown, LayoutGrid, List, Lock } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useLanguage } from "@/contexts/LanguageContext";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { ImageEditor } from "./ImageEditor";
import { CollectionTemplates } from "./CollectionTemplates";
import { BatchExportDialog } from "./BatchExportDialog";
import { ScenePresetLibrary } from "./ScenePresetLibrary";
import { uploadBase64ToStorage } from "@/lib/uploadBase64Image";

interface PromptItem {
  id: string;
  prompt: string;
  imageUrl: string | null;
  isGenerating: boolean;
  progress: number;
  error?: {
    type: 'content_policy' | 'rate_limit' | 'credits' | 'timeout' | 'region' | 'ai_failed' | 'unknown';
    message: string;
    suggestion: string;
  } | null;
}

interface CollectionGeneratorProps {
  credits: {
    total_credits: number;
    used_credits: number;
    available_credits: number;
  };
}

const FACE_PRESERVATION_INSTRUCTION = "Bảo toàn toàn bộ cấu trúc gương mặt, tỷ lệ, biểu cảm, ánh mắt, da và texture của mẫu trong ảnh gốc . Không thay đổi facial vector, không làm lại gương mặt, không chỉnh lại đường nét hay makeup. Da giữ kết cấu tự nhiên, chân thực, sắc độ và ánh sáng gốc của khuôn mặt được bảo toàn,nhưng phù hợp bối cảnh prompt, hòa hợp với môi trường";

export function CollectionGenerator({ credits }: CollectionGeneratorProps) {
  const { t, language } = useLanguage();
  const [basePrompt, setBasePrompt] = useState("");
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [isGeneratingVariations, setIsGeneratingVariations] = useState(false);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [collectionName, setCollectionName] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [currentCollectionId, setCurrentCollectionId] = useState<string | null>(null);
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [savedCollections, setSavedCollections] = useState<any[]>([]);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [isTransferringStyle, setIsTransferringStyle] = useState(false);
  const [showScenePresets, setShowScenePresets] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [characterLockEnabled, setCharacterLockEnabled] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });
  const [estimatedTimeRemaining, setEstimatedTimeRemaining] = useState<number | null>(null);
  const [batchStartTime, setBatchStartTime] = useState<number | null>(null);

  const availableCredits = credits.available_credits;

  useEffect(() => {
    loadSavedCollections();
  }, []);

  const loadSavedCollections = async () => {
    try {
      const { data, error } = await supabase
        .from("saved_collections")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      setSavedCollections(data || []);
    } catch (error: any) {
      console.error("Error loading collections:", error);
    }
  };

  // Report error to admin
  const reportErrorToAdmin = async (promptItem: PromptItem) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      await supabase.rpc('log_feature_activity', {
        _user_id: user?.id || null,
        _feature_name: 'collection_generator',
        _action: 'report',
        _status: 'reported',
        _error_type: promptItem.error?.type || 'unknown',
        _error_message: promptItem.error?.message || 'Unknown error',
        _error_suggestion: promptItem.error?.suggestion || null,
        _prompt: promptItem.prompt,
        _metadata: {
          characterLockEnabled,
          hasReferenceImage: !!referenceImage,
          timestamp: new Date().toISOString()
        }
      });
      
      toast.success(
        language === 'vi' 
          ? '✅ Đã gửi báo cáo đến Admin. Chúng tôi sẽ kiểm tra và xử lý sớm nhất!' 
          : '✅ Report sent to Admin. We will investigate and resolve this soon!'
      );
      
      // Clear the error after reporting
      setPrompts(prev => prev.map(p =>
        p.id === promptItem.id
          ? { ...p, error: null }
          : p
      ));
    } catch (error: any) {
      console.error('Error reporting to admin:', error);
      toast.error(
        language === 'vi' 
          ? 'Không thể gửi báo cáo. Vui lòng thử lại.' 
          : 'Failed to send report. Please try again.'
      );
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error(language === "vi" ? "Vui lòng chọn file ảnh" : "Please select an image file");
      return;
    }

    setIsUploadingImage(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `reference-${Date.now()}.${fileExt}`;
      const filePath = fileName;

      const { error: uploadError } = await supabase.storage
        .from("collection-images")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("collection-images")
        .getPublicUrl(filePath);

      setReferenceImage(publicUrl);
      toast.success(language === "vi" ? "Upload ảnh khuôn mặt thành công!" : "Face photo uploaded successfully!");
    } catch (error: any) {
      console.error("Error uploading image:", error);
      toast.error(language === "vi" ? "Không thể upload ảnh" : "Failed to upload image");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const removeReferenceImage = () => {
    setReferenceImage(null);
    toast.info(language === "vi" ? "Đã xóa ảnh khuôn mặt" : "Face photo removed");
  };

  const generateVariations = async () => {
    if (!basePrompt.trim()) {
      toast.error(language === "vi" ? "Vui lòng nhập mô tả chủ đề" : "Please enter a theme description");
      return;
    }

    if (characterLockEnabled && !referenceImage) {
      toast.error(
        language === "vi" 
          ? "Character Lock Mode yêu cầu ảnh tham chiếu" 
          : "Character Lock Mode requires a reference image"
      );
      return;
    }

    setIsGeneratingVariations(true);
    try {
      const enhancedPrompt = referenceImage 
        ? `${basePrompt}. ${FACE_PRESERVATION_INSTRUCTION}`
        : basePrompt;

      // Always generate exactly 5 coherent prompts
      const { data, error } = await supabase.functions.invoke("generate-prompt-variations", {
        body: {
          basePrompt: enhancedPrompt,
          language: language,
        },
      });

      if (error) throw error;

      if (data?.variations) {
        const newPrompts: PromptItem[] = data.variations.map((variation: string, idx: number) => ({
          id: `prompt-${Date.now()}-${idx}`,
          prompt: variation,
          imageUrl: null,
          isGenerating: false,
          progress: 0,
        }));

        setPrompts(newPrompts);
        toast.success(
          language === "vi" 
            ? `Đã tạo 5 prompt chi tiết trong cùng bối cảnh` 
            : `Generated 5 detailed prompts in same scene`
        );
      }
    } catch (error: any) {
      console.error("Error generating variations:", error);
      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại sau" : "Rate limit exceeded");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp thêm credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể tạo biến thể" : "Failed to generate variations");
      }
    } finally {
      setIsGeneratingVariations(false);
    }
  };

  const updatePrompt = (id: string, newPrompt: string) => {
    setPrompts(prompts.map(p => p.id === id ? { ...p, prompt: newPrompt } : p));
  };

  const removePrompt = (id: string) => {
    setPrompts(prompts.filter(p => p.id !== id));
  };

  // Parse error response to get detailed error info
  const parseImageError = (error: any, responseData?: any): PromptItem['error'] => {
    const errorMsg = typeof error === 'string' 
      ? error.toLowerCase()
      : (error?.message || error?.error || responseData?.error || JSON.stringify(error) || '').toLowerCase();
    
    const details = responseData?.details || '';
    
    // Content policy / copyright violation
    if (
      errorMsg.includes('content') && (errorMsg.includes('policy') || errorMsg.includes('safety') || errorMsg.includes('blocked')) ||
      errorMsg.includes('mô tả khác') ||
      errorMsg.includes('copyright') ||
      errorMsg.includes('inappropriate') ||
      details.includes('Both AI models failed')
    ) {
      return {
        type: 'content_policy',
        message: language === 'vi' 
          ? '⚠️ Prompt vi phạm chính sách nội dung hoặc bản quyền' 
          : '⚠️ Prompt violates content policy or copyright',
        suggestion: language === 'vi'
          ? 'Thử: Bỏ tên người nổi tiếng, thương hiệu. Dùng mô tả chung như "người phụ nữ trẻ" thay vì tên cụ thể. Tránh nội dung nhạy cảm.'
          : 'Try: Remove celebrity names, brands. Use generic descriptions like "young woman" instead of specific names. Avoid sensitive content.'
      };
    }
    
    // Rate limit
    if (errorMsg.includes('429') || errorMsg.includes('rate limit') || errorMsg.includes('quá tải')) {
      return {
        type: 'rate_limit',
        message: language === 'vi' 
          ? '⏳ Hệ thống đang quá tải' 
          : '⏳ System is overloaded',
        suggestion: language === 'vi'
          ? 'Đợi 1-2 phút rồi thử lại. Hoặc tạo từng ảnh một thay vì tạo hàng loạt.'
          : 'Wait 1-2 minutes then retry. Or generate images one by one instead of batch.'
      };
    }
    
    // Payment / Credits
    if (errorMsg.includes('402') || errorMsg.includes('payment') || errorMsg.includes('credits') || errorMsg.includes('insufficient')) {
      return {
        type: 'credits',
        message: language === 'vi' 
          ? '💳 Không đủ credits' 
          : '💳 Insufficient credits',
        suggestion: language === 'vi'
          ? 'Vui lòng nạp thêm credits tại trang Nạp credits để tiếp tục sử dụng.'
          : 'Please top up credits at the Top-up page to continue.'
      };
    }
    
    // Timeout
    if (errorMsg.includes('timeout') || errorMsg === 'timeout') {
      return {
        type: 'timeout',
        message: language === 'vi' 
          ? '⏱️ Quá thời gian xử lý' 
          : '⏱️ Request timed out',
        suggestion: language === 'vi'
          ? 'Prompt quá dài hoặc phức tạp. Thử rút gọn prompt hoặc tạo lại.'
          : 'Prompt may be too long or complex. Try shortening the prompt or retry.'
      };
    }
    
    // Region restriction
    if (errorMsg.includes('451') || errorMsg.includes('region') || errorMsg.includes('country') || errorMsg.includes('vpn')) {
      return {
        type: 'region',
        message: language === 'vi' 
          ? '🌍 Dịch vụ không khả dụng tại vùng của bạn' 
          : '🌍 Service not available in your region',
        suggestion: language === 'vi'
          ? 'Thử sử dụng VPN hoặc liên hệ hỗ trợ.'
          : 'Try using a VPN or contact support.'
      };
    }
    
    // AI Generation Failed (422 - AI returned text instead of image)
    if (errorMsg.includes('422') || errorMsg.includes('ai_generation_failed') || errorMsg.includes('không thể xử lý') || errorMsg.includes('could not process')) {
      return {
        type: 'ai_failed',
        message: language === 'vi' 
          ? '🤖 AI không thể tạo ảnh từ prompt này' 
          : '🤖 AI could not generate image from this prompt',
        suggestion: responseData?.suggestion || (language === 'vi'
          ? 'Thử: Đơn giản hóa prompt, bỏ tên nhân vật nổi tiếng, hoặc thử lại sau ít phút.'
          : 'Try: Simplify the prompt, remove celebrity names, or retry after a few minutes.')
      };
    }
    
    // Unknown error
    return {
      type: 'unknown',
      message: language === 'vi' 
        ? '❌ Không thể tạo ảnh' 
        : '❌ Failed to generate image',
      suggestion: language === 'vi'
        ? 'Thử: Đơn giản hóa prompt, bỏ các ký tự đặc biệt, hoặc tạo lại sau ít phút.'
        : 'Try: Simplify the prompt, remove special characters, or retry after a few minutes.'
    };
  };

  const generateSingleImage = async (promptItem: PromptItem) => {
    if (!promptItem.prompt.trim()) {
      toast.error(language === "vi" ? "Prompt không được rỗng" : "Prompt cannot be empty");
      return;
    }

    if (characterLockEnabled && !referenceImage) {
      toast.error(
        language === "vi" 
          ? "Character Lock Mode yêu cầu ảnh khuôn mặt của bạn. Vui lòng upload ảnh hoặc tắt Character Lock." 
          : "Character Lock Mode requires your face photo. Please upload an image or disable Character Lock."
      );
      return;
    }

    if (availableCredits < 1) {
      // Set error state directly for credits issue
      const creditsError: PromptItem['error'] = {
        type: 'credits',
        message: language === 'vi' ? '💳 Không đủ credits' : '💳 Insufficient credits',
        suggestion: language === 'vi'
          ? 'Vui lòng nạp thêm credits tại trang Nạp credits để tiếp tục sử dụng.'
          : 'Please top up credits at the Top-up page to continue.'
      };
      setPrompts(prev => prev.map(p =>
        p.id === promptItem.id
          ? { ...p, error: creditsError }
          : p
      ));
      toast.error(language === "vi" ? "Không đủ credits. Vui lòng nạp thêm!" : "Not enough credits. Please top up!");
      return;
    }

    // Update state to show generating, clear previous error
    setPrompts(prev => prev.map(p => 
      p.id === promptItem.id 
        ? { ...p, isGenerating: true, progress: 0, error: null } 
        : p
    ));

    // Simulate progress
    const progressInterval = setInterval(() => {
      setPrompts(prev => prev.map(p => 
        p.id === promptItem.id && p.progress < 90
          ? { ...p, progress: p.progress + 10 }
          : p
      ));
    }, 500);

    try {
      // Add timeout wrapper for API calls (60 seconds)
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('timeout')), 60000)
      );

      let apiCall;
      if (characterLockEnabled && referenceImage) {
        // Use process-image with mimic-style for face preservation
        apiCall = supabase.functions.invoke("process-image", {
          body: {
            imageUrl: referenceImage,
            operation: 'mimic-style',
            prompt: promptItem.prompt,
            options: {
              intensity: 100,
              transformMode: 2,
              ignoreReference: true,
            },
            language: language
          },
        });
      } else {
        // Text-to-image generation without face preservation
        apiCall = supabase.functions.invoke("generate-style-preview", {
          body: {
            prompt: promptItem.prompt,
            width: 1024,
            height: 1024,
          },
        });
      }

      const response = await Promise.race([apiCall, timeoutPromise]) as any;
      
      clearInterval(progressInterval);

      if (response.error) {
        console.error("API error:", response.error);
        console.error("API error data:", response.data);
        
        // Check if response.data contains error details from edge function
        const errorData = response.data;
        if (errorData?.code === 'INSUFFICIENT_CREDITS' || errorData?.error?.includes('credits') || errorData?.error?.includes('hết credits')) {
          throw { 
            errorInfo: {
              type: 'credits' as const,
              message: language === 'vi' ? '💳 Không đủ credits' : '💳 Insufficient credits',
              suggestion: language === 'vi'
                ? `Bạn có ${errorData?.current_balance || 0} credits. Vui lòng nạp thêm tại trang Nạp credits.`
                : `You have ${errorData?.current_balance || 0} credits. Please top up at the Top-up page.`
            },
            data: errorData 
          };
        }
        
        throw { error: response.error, data: errorData };
      }

      // Handle successful response
      const imageUrl =
        response.data?.processedImageUrl ||
        response.data?.resultImage ||
        response.data?.previewImage ||
        response.data?.imageUrl ||
        response.data?.processedUrl;
      
      if (imageUrl) {
        // Upload base64 to storage if needed (avoid storing large base64 in state)
        let finalImageUrl = imageUrl;
        if (imageUrl.startsWith('data:image')) {
          console.log('Uploading base64 image to storage...');
          const uploadedUrl = await uploadBase64ToStorage(imageUrl, 'generated-images', 'collections');
          if (uploadedUrl && !uploadedUrl.startsWith('data:image')) {
            finalImageUrl = uploadedUrl;
            console.log('Successfully converted base64 to URL:', finalImageUrl);
          }
        }
        
        // Force state update to ensure UI reflects the change
        setPrompts(prev => {
          const updated = prev.map(p =>
            p.id === promptItem.id
              ? { ...p, imageUrl: finalImageUrl, isGenerating: false, progress: 100, error: null }
              : p
          );
          console.log("Updated prompts state:", updated);
          return updated;
        });
        
        // Force a re-render to ensure the UI updates
        await new Promise(resolve => setTimeout(resolve, 100));
        
        toast.success(
          language === "vi" 
            ? (characterLockEnabled ? "Tạo ảnh thành công với khuôn mặt của bạn!" : "Tạo ảnh thành công!") 
            : (characterLockEnabled ? "Image generated with your face preserved!" : "Image generated!")
        );
      } else {
        // No image URL returned - parse the response for error details
        const errorInfo = parseImageError(response.error || 'No image returned', response.data);
        throw { errorInfo, data: response.data };
      }
    } catch (error: any) {
      console.error("Error generating image:", error);
      clearInterval(progressInterval);
      
      // Parse the error to get detailed info
      const errorInfo = error.errorInfo || parseImageError(error.error || error, error.data);
      
      setPrompts(prev => prev.map(p =>
        p.id === promptItem.id
          ? { ...p, isGenerating: false, progress: 0, error: errorInfo }
          : p
      ));

      // Show toast with detailed error
      toast.error(
        <div className="space-y-1">
          <div className="font-medium">{errorInfo.message}</div>
          <div className="text-xs opacity-80">{errorInfo.suggestion}</div>
        </div>,
        { duration: 6000 }
      );
    }
  };

  const generateAllImages = async () => {
    const ungenerated = prompts.filter(p => !p.imageUrl && p.prompt.trim());
    
    if (ungenerated.length === 0) {
      toast.error(language === "vi" ? "Không có prompt nào để tạo" : "No prompts to generate");
      return;
    }

    if (availableCredits < ungenerated.length) {
      toast.error(
        language === "vi" 
          ? `Cần ${ungenerated.length} credits, bạn có ${availableCredits}` 
          : `Need ${ungenerated.length} credits, you have ${availableCredits}`
      );
      return;
    }

    setIsGeneratingAll(true);
    setBatchProgress({ current: 0, total: ungenerated.length });
    setBatchStartTime(Date.now());
    setEstimatedTimeRemaining(null);

    try {
      // Batch processing: Generate 4 images at a time for optimal speed
      const batchSize = 4;
      const batches: typeof ungenerated[] = [];
      
      for (let i = 0; i < ungenerated.length; i += batchSize) {
        batches.push(ungenerated.slice(i, i + batchSize));
      }
      
      let successCount = 0;
      let failCount = 0;
      
      for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
        const batch = batches[batchIndex];
        
        // Process batch in parallel with timeout for each image
        const batchPromises = batch.map(async (promptItem, indexInBatch) => {
          try {
            await generateSingleImage(promptItem);
            
            // Update progress
            const currentProgress = batchIndex * batchSize + indexInBatch + 1;
            setBatchProgress({ current: currentProgress, total: ungenerated.length });
            
            // Calculate estimated time remaining
            if (batchStartTime) {
              const elapsedTime = Date.now() - batchStartTime;
              const avgTimePerImage = elapsedTime / currentProgress;
              const remainingImages = ungenerated.length - currentProgress;
              const estimatedRemaining = Math.ceil((avgTimePerImage * remainingImages) / 1000); // in seconds
              setEstimatedTimeRemaining(estimatedRemaining);
            }
            
            // Check if the image was actually generated successfully
            const updatedPrompt = prompts.find(p => p.id === promptItem.id);
            if (updatedPrompt?.imageUrl) {
              return { success: true };
            } else {
              return { success: false };
            }
          } catch (error) {
            console.error('Error generating image:', error);
            return { success: false };
          }
        });
        
        // Wait for batch to complete with timeout per batch
        const batchTimeout = new Promise<{ success: boolean }[]>((_, reject) => 
          setTimeout(() => reject(new Error('Batch timeout')), 300000) // 5 minutes per batch
        );
        
        const results = await Promise.race([
          Promise.allSettled(batchPromises),
          batchTimeout
        ]) as PromiseSettledResult<{ success: boolean }>[];
        
        // Count results
        results.forEach((result) => {
          if (result.status === 'fulfilled' && result.value.success) {
            successCount++;
          } else {
            failCount++;
          }
        });
        
        // Small delay between batches to avoid rate limits
        if (batchIndex < batches.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }
      
      if (failCount > 0) {
        toast.success(
          language === "vi" 
            ? `Tạo thành công ${successCount}/${ungenerated.length} ảnh (${batches.length} lô)` 
            : `Generated ${successCount}/${ungenerated.length} images (${batches.length} batches)`
        );
      } else {
        toast.success(
          language === "vi" 
            ? `✨ Tạo thành công ${successCount} ảnh trong ${batches.length} lô!` 
            : `✨ Generated ${successCount} images in ${batches.length} batches!`
        );
      }
    } catch (error: any) {
      console.error('Batch generation error:', error);
      toast.error(
        language === "vi" 
          ? "Lỗi khi tạo ảnh hàng loạt" 
          : "Error generating batch"
      );
    } finally {
      // Always reset loading state
      setIsGeneratingAll(false);
      setBatchProgress({ current: 0, total: 0 });
      setEstimatedTimeRemaining(null);
      setBatchStartTime(null);
    }
  };

  const downloadImage = (imageUrl: string, index: number) => {
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = `collection-${index + 1}-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadAll = () => {
    prompts.forEach((p, idx) => {
      if (p.imageUrl) {
        setTimeout(() => downloadImage(p.imageUrl!, idx), idx * 500);
      }
    });
    toast.success(language === "vi" ? "Đang tải tất cả ảnh" : "Downloading all images");
  };

  const saveCollection = async () => {
    if (!collectionName.trim()) {
      toast.error(language === "vi" ? "Vui lòng đặt tên Collection" : "Please name your Collection");
      return;
    }

    if (prompts.length === 0) {
      toast.error(language === "vi" ? "Collection trống" : "Collection is empty");
      return;
    }

    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Generate share token
      const shareToken = Math.random().toString(36).substring(2, 15);

      // Save or update collection
      const collectionData = {
        user_id: user.id,
        name: collectionName,
        base_prompt: basePrompt,
        reference_image_url: referenceImage,
        share_token: shareToken,
        is_public: false,
        character_lock_enabled: characterLockEnabled,
      };

      let collectionId = currentCollectionId;

      if (collectionId) {
        const { error } = await supabase
          .from("saved_collections")
          .update(collectionData)
          .eq("id", collectionId);

        if (error) throw error;

        // Delete old prompts
        await supabase
          .from("collection_prompts")
          .delete()
          .eq("collection_id", collectionId);
      } else {
        const { data, error } = await supabase
          .from("saved_collections")
          .insert(collectionData)
          .select()
          .single();

        if (error) throw error;
        collectionId = data.id;
        setCurrentCollectionId(collectionId);
      }

      // Save prompts
      const promptsData = prompts.map((p, idx) => ({
        collection_id: collectionId,
        prompt_text: p.prompt,
        image_url: p.imageUrl,
        display_order: idx,
      }));

      const { error: promptsError } = await supabase
        .from("collection_prompts")
        .insert(promptsData);

      if (promptsError) throw promptsError;

      toast.success(language === "vi" ? "Đã lưu Collection!" : "Collection saved!");
      loadSavedCollections();
    } catch (error: any) {
      console.error("Error saving collection:", error);
      toast.error(language === "vi" ? "Không thể lưu Collection" : "Failed to save Collection");
    } finally {
      setIsSaving(false);
    }
  };

  const loadCollection = async (collectionId: string) => {
    try {
      const { data: collection, error: collError } = await supabase
        .from("saved_collections")
        .select("*")
        .eq("id", collectionId)
        .single();

      if (collError) throw collError;

      const { data: promptsData, error: promptsError } = await supabase
        .from("collection_prompts")
        .select("*")
        .eq("collection_id", collectionId)
        .order("display_order", { ascending: true });

      if (promptsError) throw promptsError;

      setCurrentCollectionId(collectionId);
      setCollectionName(collection.name);
      setBasePrompt(collection.base_prompt);
      setReferenceImage(collection.reference_image_url);
      setCharacterLockEnabled(collection.character_lock_enabled || false);

      const loadedPrompts: PromptItem[] = promptsData.map((p) => ({
        id: p.id,
        prompt: p.prompt_text,
        imageUrl: p.image_url,
        isGenerating: false,
        progress: 100,
      }));

      setPrompts(loadedPrompts);
      setShowLoadDialog(false);
      toast.success(language === "vi" ? "Đã tải Collection!" : "Collection loaded!");
    } catch (error: any) {
      console.error("Error loading collection:", error);
      toast.error(language === "vi" ? "Không thể tải Collection" : "Failed to load Collection");
    }
  };

  const shareCollection = async () => {
    if (!currentCollectionId) {
      toast.error(language === "vi" ? "Lưu Collection trước khi share" : "Save Collection before sharing");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("saved_collections")
        .update({ is_public: true })
        .eq("id", currentCollectionId)
        .select("share_token")
        .single();

      if (error) throw error;

      const shareUrl = `${window.location.origin}/collection/${data.share_token}`;
      await navigator.clipboard.writeText(shareUrl);
      
      toast.success(language === "vi" ? "Đã copy link chia sẻ!" : "Share link copied!");
    } catch (error: any) {
      console.error("Error sharing collection:", error);
      toast.error(language === "vi" ? "Không thể share Collection" : "Failed to share Collection");
    }
  };

  const handleSaveEditedImage = async (promptId: string, editedImageDataUrl: string) => {
    try {
      // Convert data URL to blob
      const response = await fetch(editedImageDataUrl);
      const blob = await response.blob();
      
      const fileName = `edited-${Date.now()}.png`;
      const { error: uploadError } = await supabase.storage
        .from("collection-images")
        .upload(fileName, blob);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("collection-images")
        .getPublicUrl(fileName);

      // Update prompt with edited image
      setPrompts(prompts.map(p =>
        p.id === promptId
          ? { ...p, imageUrl: publicUrl }
          : p
      ));

      setEditingImageId(null);
      toast.success(language === "vi" ? "Đã lưu ảnh đã chỉnh sửa!" : "Edited image saved!");
    } catch (error: any) {
      console.error("Error saving edited image:", error);
      toast.error(language === "vi" ? "Không thể lưu ảnh" : "Failed to save image");
    }
  };

  const applyTemplate = (template: any) => {
    setBasePrompt(template.base_prompt_structure);
    setShowTemplates(false);
    toast.success(language === "vi" ? `Đã áp dụng template "${template.name}"` : `Applied template "${template.name}"`);
  };

  const applyScenePreset = (preset: any) => {
    setBasePrompt(preset.basePrompt);
    setShowScenePresets(false);
    toast.success(
      language === "vi" 
        ? `Đã áp dụng bối cảnh "${preset.nameVi}"` 
        : `Applied scene "${preset.nameEn}"`
    );
  };

  const transferStyleToAll = async () => {
    if (!referenceImage) {
      toast.error(language === "vi" ? "Vui lòng upload ảnh tham chiếu để transfer style" : "Please upload a reference image for style transfer");
      return;
    }

    const generatedImages = prompts.filter(p => p.imageUrl);
    
    if (generatedImages.length === 0) {
      toast.error(language === "vi" ? "Chưa có ảnh nào để transfer style" : "No images to transfer style");
      return;
    }

    if (availableCredits < generatedImages.length) {
      toast.error(
        language === "vi" 
          ? `Cần ${generatedImages.length} credits cho style transfer` 
          : `Need ${generatedImages.length} credits for style transfer`
      );
      return;
    }

    setIsTransferringStyle(true);

    try {
      for (const promptItem of generatedImages) {
        console.log(`Transferring style to image ${promptItem.id}...`);

        const { data, error } = await supabase.functions.invoke("generate-style-preview", {
          body: {
            baseImage: promptItem.imageUrl,
            prompt: `Apply the exact visual style, color palette, lighting, and artistic characteristics from the reference image to this image. Maintain the original composition and subject but adopt the style completely.`,
            referenceImageUrl: referenceImage,
          },
        });

        if (error) {
          console.error(`Error transferring style to ${promptItem.id}:`, error);
          continue;
        }

        if (data?.previewImage) {
          setPrompts(prev => prev.map(p =>
            p.id === promptItem.id
              ? { ...p, imageUrl: data.previewImage }
              : p
          ));
        }

        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      toast.success(
        language === "vi" 
          ? `Đã transfer style cho ${generatedImages.length} ảnh!` 
          : `Style transferred to ${generatedImages.length} images!`
      );
    } catch (error: any) {
      console.error("Error transferring style:", error);
      toast.error(language === "vi" ? "Không thể transfer style" : "Failed to transfer style");
    } finally {
      setIsTransferringStyle(false);
    }
  };

  const enhanceAllImages = async () => {
    const imagesWithUrl = prompts.filter(p => p.imageUrl);
    
    if (imagesWithUrl.length === 0) {
      toast.error(language === "vi" ? "Không có ảnh nào để enhance" : "No images to enhance");
      return;
    }

    if (availableCredits < imagesWithUrl.length) {
      toast.error(
        language === "vi" 
          ? `Cần ${imagesWithUrl.length} credits, bạn có ${availableCredits}` 
          : `Need ${imagesWithUrl.length} credits, you have ${availableCredits}`
      );
      return;
    }

    setIsEnhancing(true);
    let successCount = 0;

    try {
      for (const promptItem of imagesWithUrl) {
        try {
          const { data, error } = await supabase.functions.invoke("enhance-image", {
            body: { imageUrl: promptItem.imageUrl },
          });

          if (error) throw error;

          if (data?.enhancedImageUrl) {
            // Convert base64 to blob and upload
            const response = await fetch(data.enhancedImageUrl);
            const blob = await response.blob();
            
            const fileName = `enhanced-${Date.now()}-${Math.random()}.png`;
            const { error: uploadError } = await supabase.storage
              .from("collection-images")
              .upload(fileName, blob);

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
              .from("collection-images")
              .getPublicUrl(fileName);

            // Update prompt with enhanced image
            setPrompts(prev => prev.map(p =>
              p.id === promptItem.id
                ? { ...p, imageUrl: publicUrl }
                : p
            ));

            successCount++;
          }
        } catch (error: any) {
          console.error(`Failed to enhance image ${promptItem.id}:`, error);
        }

        // Small delay between enhancements
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      toast.success(
        language === "vi" 
          ? `Đã enhance ${successCount}/${imagesWithUrl.length} ảnh!` 
          : `Enhanced ${successCount}/${imagesWithUrl.length} images!`
      );
    } catch (error: any) {
      console.error("Error enhancing images:", error);
      toast.error(language === "vi" ? "Không thể enhance ảnh" : "Failed to enhance images");
    } finally {
      setIsEnhancing(false);
    }
  };

  const editingPrompt = prompts.find(p => p.id === editingImageId);

  return (
    <div className="space-y-6">
      {/* Export Dialog */}
      <BatchExportDialog
        open={showExportDialog}
        onOpenChange={setShowExportDialog}
        prompts={prompts}
        collectionName={collectionName}
      />

      {/* Image Editor Dialog */}
      {editingPrompt && editingPrompt.imageUrl && (
        <Dialog open={!!editingImageId} onOpenChange={() => setEditingImageId(null)}>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>
                {language === "vi" ? "Chỉnh sửa ảnh" : "Edit Image"}
              </DialogTitle>
            </DialogHeader>
            <ImageEditor
              imageUrl={editingPrompt.imageUrl}
              onSave={(dataUrl) => handleSaveEditedImage(editingPrompt.id, dataUrl)}
              onCancel={() => setEditingImageId(null)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Load Collection Dialog */}
      <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {language === "vi" ? "Tải Collection đã lưu" : "Load Saved Collection"}
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="h-[400px]">
            <div className="space-y-2">
              {savedCollections.map((coll) => (
                <Card
                  key={coll.id}
                  className="p-4 cursor-pointer hover:bg-accent"
                  onClick={() => loadCollection(coll.id)}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium">{coll.name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {new Date(coll.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Templates Dialog */}
      <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
        <DialogContent className="max-w-4xl">
          <CollectionTemplates onSelectTemplate={applyTemplate} />
        </DialogContent>
      </Dialog>

      {/* Scene Presets Dialog */}
      <Dialog open={showScenePresets} onOpenChange={setShowScenePresets}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <ScenePresetLibrary onSelectPreset={applyScenePreset} />
        </DialogContent>
      </Dialog>

      {/* Batch Generation Progress */}
      {isGeneratingAll && batchProgress.total > 0 && (
        <Card className="border-primary bg-primary/5">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">
                      {language === "vi" ? "Đang tạo ảnh hàng loạt..." : "Batch Generation in Progress..."}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {language === "vi" 
                        ? `Đang tạo ảnh ${batchProgress.current}/${batchProgress.total}` 
                        : `Generating image ${batchProgress.current}/${batchProgress.total}`}
                    </p>
                  </div>
                </div>
                {estimatedTimeRemaining !== null && estimatedTimeRemaining > 0 && (
                  <div className="text-right">
                    <p className="text-sm font-medium">
                      {language === "vi" ? "Thời gian còn lại" : "Time Remaining"}
                    </p>
                    <p className="text-2xl font-bold text-primary">
                      {estimatedTimeRemaining < 60 
                        ? `${estimatedTimeRemaining}s`
                        : `${Math.floor(estimatedTimeRemaining / 60)}m ${estimatedTimeRemaining % 60}s`
                      }
                    </p>
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Progress 
                  value={(batchProgress.current / batchProgress.total) * 100} 
                  className="h-3"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    {language === "vi" ? "Tiến độ:" : "Progress:"} {Math.round((batchProgress.current / batchProgress.total) * 100)}%
                  </span>
                  <span>
                    {batchProgress.current}/{batchProgress.total} {language === "vi" ? "ảnh" : "images"}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Base Prompt Input */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                {language === "vi" ? "Bộ Sưu Tập Ảnh" : "Image Collection"}
              </CardTitle>
              <CardDescription>
                {language === "vi"
                  ? "Tạo nhiều biến thể ảnh từ một chủ đề với AI gợi ý"
                  : "Generate multiple image variations from one theme with AI suggestions"}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowScenePresets(true)}>
                <LayoutGrid className="w-4 h-4 mr-1" />
                {language === "vi" ? "Bối Cảnh" : "Scenes"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowTemplates(true)}>
                <Sparkles className="w-4 h-4 mr-1" />
                {language === "vi" ? "Templates" : "Templates"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowLoadDialog(true)}>
                <FolderOpen className="w-4 h-4 mr-1" />
                {language === "vi" ? "Tải" : "Load"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Your Face Photo Upload */}
          <div className="space-y-2">
            <Label className="text-sm font-medium flex items-center gap-2">
              <ImageIcon className="h-4 w-4" />
              {language === "vi" ? "📸 Ảnh Khuôn Mặt Của Bạn" : "📸 Your Face Photo"}
              {characterLockEnabled && <Badge variant="destructive" className="text-[10px]">{language === "vi" ? "Bắt buộc" : "Required"}</Badge>}
            </Label>
            <p className="text-xs text-muted-foreground">
              {language === "vi" 
                ? "Upload ảnh chân dung rõ mặt của BẠN. AI sẽ GIỮ NGUYÊN 100% khuôn mặt bạn và chỉ thay đổi trang phục/bối cảnh theo từng prompt." 
                : "Upload a clear portrait of YOURSELF. AI will PRESERVE 100% your face and only transform outfit/background per prompt."}
            </p>
            <div className="flex gap-2">
              {referenceImage ? (
                <div className="relative w-32 h-32 rounded-lg overflow-hidden border">
                  <img src={referenceImage} alt="Your face" className="w-full h-full object-cover" />
                  <Button
                    variant="destructive"
                    size="sm"
                    className="absolute top-1 right-1 h-6 w-6 p-0"
                    onClick={removeReferenceImage}
                    disabled={isGeneratingVariations || isGeneratingAll}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ) : (
                <label className="w-32 h-32 border-2 border-dashed rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors">
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={isUploadingImage || isGeneratingVariations || isGeneratingAll}
                    className="hidden"
                  />
                  {isUploadingImage ? (
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  ) : (
                    <>
                      <Upload className="w-6 h-6 text-muted-foreground mb-1" />
                      <span className="text-xs text-muted-foreground text-center px-2">
                        {language === "vi" ? "Upload ảnh của bạn" : "Upload your photo"}
                      </span>
                    </>
                  )}
                </label>
              )}
              {referenceImage && (
                <div className="flex-1 flex items-center">
                  <Badge variant="secondary" className="text-xs">
                    <ImageIcon className="w-3 h-3 mr-1" />
                    {language === "vi" ? "Khuôn mặt của bạn sẽ được bảo toàn" : "Your face will be preserved"}
                  </Badge>
                </div>
              )}
            </div>
          </div>

          {/* Character Lock Mode */}
          {referenceImage && (
            <div className="space-y-2 p-4 border rounded-lg bg-muted/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock className={`w-4 h-4 ${characterLockEnabled ? "text-primary" : "text-muted-foreground"}`} />
                  <Label htmlFor="character-lock" className="text-sm font-medium cursor-pointer">
                    {language === "vi" ? "Character Lock Mode" : "Character Lock Mode"}
                  </Label>
                </div>
                <Switch
                  id="character-lock"
                  checked={characterLockEnabled}
                  onCheckedChange={setCharacterLockEnabled}
                  disabled={isGeneratingVariations || isGeneratingAll}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {language === "vi" 
                  ? "Bật để GIỮ NGUYÊN 100% khuôn mặt của BẠN trong tất cả ảnh của collection. AI chỉ thay đổi trang phục và bối cảnh theo prompt. Không cần retry, không tốn credits thừa."
                  : "Enable to PRESERVE 100% YOUR face in ALL images of the collection. AI only transforms outfit and background per prompt. No retries needed, no extra credits wasted."}
              </p>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label htmlFor="base-prompt" className="text-sm font-medium">
                {language === "vi" ? "Chủ đề gốc" : "Base Theme"}
              </Label>
              <Badge variant="outline" className="text-xs">
                {availableCredits} credits
              </Badge>
            </div>
            <Textarea
              id="base-prompt"
              value={basePrompt}
              onChange={(e) => setBasePrompt(e.target.value)}
              placeholder={
                language === "vi"
                  ? "VD: Một cô gái trong rừng mùa thu..."
                  : "E.g.: A girl in autumn forest..."
              }
              className="min-h-[100px]"
              disabled={isGeneratingVariations || isGeneratingAll}
            />
          </div>

          <div className="space-y-2">
            <Button
              onClick={generateVariations}
              disabled={!basePrompt.trim() || isGeneratingVariations || isGeneratingAll}
              className="w-full"
            >
              {isGeneratingVariations ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {language === "vi" ? "Đang tạo..." : "Generating..."}
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  {language === "vi" ? "AI Gợi ý 5 Biến Thể" : "AI Suggest 5 Variations"}
                </>
              )}
            </Button>

            {prompts.length > 0 && (
              <div className="flex gap-2">
                <Input
                  placeholder={language === "vi" ? "Tên Collection..." : "Collection name..."}
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  onClick={saveCollection}
                  disabled={isSaving || !collectionName.trim()}
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-1" />
                      {language === "vi" ? "Lưu" : "Save"}
                    </>
                  )}
                </Button>
                {currentCollectionId && (
                  <Button variant="outline" onClick={shareCollection}>
                    <Share2 className="w-4 h-4 mr-1" />
                    {language === "vi" ? "Share" : "Share"}
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Prompt List */}
      {prompts.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">
                {language === "vi" ? "Danh sách Prompt" : "Prompt List"} ({prompts.length})
              </CardTitle>
              <div className="flex gap-2">
                {prompts.some(p => p.imageUrl) && (
                  <>
                    <Button
                      variant={viewMode === "grid" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setViewMode("grid")}
                    >
                      <LayoutGrid className="w-4 h-4 mr-1" />
                      {language === "vi" ? "Mood Board" : "Mood Board"}
                    </Button>
                    <Button
                      variant={viewMode === "list" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setViewMode("list")}
                    >
                      <List className="w-4 h-4 mr-1" />
                      {language === "vi" ? "Danh Sách" : "List"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={enhanceAllImages}
                      disabled={isEnhancing || availableCredits < prompts.filter(p => p.imageUrl).length}
                    >
                      {isEnhancing ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          {language === "vi" ? "Đang enhance..." : "Enhancing..."}
                        </>
                      ) : (
                        <>
                          <Zap className="w-4 h-4 mr-1" />
                          {language === "vi" ? "AI Enhance" : "AI Enhance"}
                        </>
                      )}
                    </Button>
                    {referenceImage && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={transferStyleToAll}
                        disabled={isTransferringStyle || availableCredits < prompts.filter(p => p.imageUrl).length}
                      >
                        {isTransferringStyle ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                            {language === "vi" ? "Đang transfer..." : "Transferring..."}
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 mr-1" />
                            {language === "vi" ? "Style Transfer" : "Style Transfer"}
                          </>
                        )}
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => setShowExportDialog(true)}>
                      <FileDown className="w-4 h-4 mr-1" />
                      {language === "vi" ? "Export" : "Export"}
                    </Button>
                    <Button variant="outline" size="sm" onClick={downloadAll}>
                      <Download className="w-4 h-4 mr-1" />
                      {language === "vi" ? "Tải tất cả" : "Download All"}
                    </Button>
                  </>
                )}
                <Button
                  onClick={generateAllImages}
                  disabled={
                    isGeneratingAll || 
                    prompts.filter(p => !p.imageUrl && p.prompt.trim()).length === 0 ||
                    availableCredits < prompts.filter(p => !p.imageUrl && p.prompt.trim()).length
                  }
                  size="sm"
                >
                  {isGeneratingAll ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      {language === "vi" ? "Đang tạo..." : "Generating..."}
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4 mr-1" />
                      {language === "vi" ? "Tạo tất cả" : "Generate All"}
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {viewMode === "grid" && prompts.some(p => p.imageUrl) ? (
              // Mood Board Grid View
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {prompts
                  .filter(p => p.imageUrl)
                  .map((promptItem, index) => (
                    <div key={promptItem.id} className="group relative">
                      <div className="aspect-square rounded-lg overflow-hidden bg-muted border">
                        {promptItem.imageUrl && (
                          <img 
                            src={promptItem.imageUrl} 
                            alt={`Generated ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex flex-col items-center justify-center gap-2 p-2">
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => window.open(promptItem.imageUrl!, '_blank')}
                          >
                            <ImageIcon className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setEditingImageId(promptItem.id)}
                          >
                            <Edit className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => downloadImage(promptItem.imageUrl!, index)}
                          >
                            <Download className="w-3 h-3" />
                          </Button>
                        </div>
                        <p className="text-xs text-white text-center line-clamp-2">
                          {promptItem.prompt}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              // List View
              <ScrollArea className="h-[600px] pr-4">
                <div className="space-y-4">
                {prompts.map((promptItem, index) => (
                  <Card key={promptItem.id} className={`overflow-hidden ${promptItem.error && !promptItem.imageUrl ? 'border-destructive/30' : ''}`}>
                    <CardContent className="p-4">
                      <div className="flex gap-4">
                        {/* Image Preview */}
                        <div className={`w-32 h-32 flex-shrink-0 rounded-lg overflow-hidden bg-muted border ${promptItem.error && !promptItem.imageUrl ? 'border-destructive/30 bg-destructive/5' : ''}`}>
                          {promptItem.isGenerating ? (
                            <div className="w-full h-full flex flex-col items-center justify-center">
                              <Loader2 className="w-6 h-6 animate-spin text-primary mb-2" />
                              <Progress value={promptItem.progress} className="w-20" />
                            </div>
                          ) : promptItem.imageUrl ? (
                            <img 
                              src={promptItem.imageUrl} 
                              alt={`Generated ${index + 1}`}
                              className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                              onClick={() => window.open(promptItem.imageUrl!, '_blank')}
                            />
                          ) : promptItem.error ? (
                            <div className="w-full h-full flex flex-col items-center justify-center text-destructive p-2 text-center">
                              <span className="text-2xl mb-1">
                                {promptItem.error.type === 'content_policy' && '⚠️'}
                                {promptItem.error.type === 'rate_limit' && '⏳'}
                                {promptItem.error.type === 'credits' && '💳'}
                                {promptItem.error.type === 'timeout' && '⏱️'}
                                {promptItem.error.type === 'region' && '🌍'}
                                {promptItem.error.type === 'unknown' && '❌'}
                              </span>
                              <span className="text-[10px] leading-tight font-medium">
                                {language === 'vi' ? 'Lỗi' : 'Error'}
                              </span>
                            </div>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                              <Sparkles className="w-8 h-8 opacity-30" />
                            </div>
                          )}
                        </div>

                        {/* Prompt Input */}
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs text-muted-foreground">
                              Prompt #{index + 1}
                            </Label>
                            <div className="flex gap-1">
                              {promptItem.imageUrl && (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingImageId(promptItem.id)}
                                    className="h-7 w-7 p-0"
                                    title={language === "vi" ? "Chỉnh sửa" : "Edit"}
                                  >
                                    <Edit className="w-3 h-3" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => downloadImage(promptItem.imageUrl!, index)}
                                    className="h-7 w-7 p-0"
                                  >
                                    <Download className="w-3 h-3" />
                                  </Button>
                                </>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => removePrompt(promptItem.id)}
                                disabled={promptItem.isGenerating || isGeneratingAll}
                                className="h-7 w-7 p-0"
                              >
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>

                          <Textarea
                            value={promptItem.prompt}
                            onChange={(e) => updatePrompt(promptItem.id, e.target.value)}
                            placeholder={language === "vi" ? "Nhập mô tả..." : "Enter description..."}
                            className="min-h-[80px] text-sm"
                            disabled={promptItem.isGenerating || isGeneratingAll}
                          />

                          <Button
                            onClick={() => generateSingleImage(promptItem)}
                            disabled={
                              !promptItem.prompt.trim() ||
                              promptItem.isGenerating ||
                              isGeneratingAll ||
                              availableCredits < 1
                            }
                            size="sm"
                            variant="outline"
                            className="w-full"
                          >
                            {promptItem.isGenerating ? (
                              <>
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                {language === "vi" ? "Đang tạo..." : "Generating..."}
                              </>
                            ) : promptItem.imageUrl ? (
                              <>
                                <Wand2 className="w-3 h-3 mr-1" />
                                {language === "vi" ? "Tạo lại" : "Regenerate"}
                              </>
                            ) : (
                              <>
                                <Wand2 className="w-3 h-3 mr-1" />
                                {language === "vi" ? "Tạo ảnh" : "Generate"}
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                      
                      {/* Error Message Display */}
                      {promptItem.error && !promptItem.isGenerating && (
                        <div className="mt-3 p-3 rounded-lg bg-destructive/10 border border-destructive/30">
                          <div className="flex items-start gap-2">
                            <span className="text-lg flex-shrink-0">
                              {promptItem.error.type === 'content_policy' && '⚠️'}
                              {promptItem.error.type === 'rate_limit' && '⏳'}
                              {promptItem.error.type === 'credits' && '💳'}
                              {promptItem.error.type === 'timeout' && '⏱️'}
                              {promptItem.error.type === 'region' && '🌍'}
                              {promptItem.error.type === 'unknown' && '❌'}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-destructive">{promptItem.error.message}</p>
                              <p className="text-xs text-muted-foreground mt-1">{promptItem.error.suggestion}</p>
                              <Button
                                variant="outline"
                                size="sm"
                                className="mt-2 text-xs h-7"
                                onClick={() => reportErrorToAdmin(promptItem)}
                              >
                                📢 {language === 'vi' ? 'Báo cáo Admin' : 'Report to Admin'}
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
