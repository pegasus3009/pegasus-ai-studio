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

interface PromptItem {
  id: string;
  prompt: string;
  imageUrl: string | null;
  isGenerating: boolean;
  progress: number;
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
  const [retryStrategy, setRetryStrategy] = useState<'conservative' | 'aggressive'>('conservative');

  const availableCredits = credits.available_credits;
  
  const getMaxRetries = () => retryStrategy === 'aggressive' ? 3 : 1;
  const getPromptAdjustmentStrength = () => retryStrategy === 'aggressive' ? 'EXTREMELY STRICT' : 'carefully';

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
      toast.success(language === "vi" ? "Upload ảnh thành công!" : "Image uploaded successfully!");
    } catch (error: any) {
      console.error("Error uploading image:", error);
      toast.error(language === "vi" ? "Không thể upload ảnh" : "Failed to upload image");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const removeReferenceImage = () => {
    setReferenceImage(null);
    toast.info(language === "vi" ? "Đã xóa ảnh tham chiếu" : "Reference image removed");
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

  const generateSingleImage = async (
    promptItem: PromptItem, 
    retryCount: number = 0,
    adjustedPromptPrefix: string = ""
  ) => {
    if (!promptItem.prompt.trim()) {
      toast.error(language === "vi" ? "Prompt không được rỗng" : "Prompt cannot be empty");
      return;
    }

    if (characterLockEnabled && !referenceImage) {
      toast.error(
        language === "vi" 
          ? "Character Lock Mode yêu cầu ảnh tham chiếu. Vui lòng upload ảnh hoặc tắt Character Lock." 
          : "Character Lock Mode requires a reference image. Please upload an image or disable Character Lock."
      );
      return;
    }

    if (availableCredits < 1) {
      toast.error(language === "vi" ? "Không đủ credits" : "Not enough credits");
      return;
    }

    // Update state to show generating - use functional update
    setPrompts(prev => prev.map(p => 
      p.id === promptItem.id 
        ? { ...p, isGenerating: true, progress: 0 } 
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
      // Build the prompt with adjustments from previous retry (if any)
      let finalPrompt = promptItem.prompt;
      
      if (adjustedPromptPrefix) {
        finalPrompt = `${adjustedPromptPrefix}\n\n${promptItem.prompt}`;
      }
      
      const enhancedPrompt = referenceImage
        ? `${finalPrompt}. ${FACE_PRESERVATION_INSTRUCTION}`
        : finalPrompt;

      // Show retry status
      if (retryCount > 0) {
        const maxRetries = getMaxRetries();
        toast.info(
          language === "vi" 
            ? `🔄 Retry lần ${retryCount}/${maxRetries} (${retryStrategy === 'aggressive' ? 'Aggressive' : 'Conservative'} mode)` 
            : `🔄 Retry attempt ${retryCount}/${maxRetries} (${retryStrategy === 'aggressive' ? 'Aggressive' : 'Conservative'} mode)`,
          { duration: 3000 }
        );
      }

      const { data, error } = await supabase.functions.invoke("generate-style-preview", {
        body: {
          prompt: enhancedPrompt,
          width: 1024,
          height: 1024,
          referenceImageUrl: referenceImage,
          characterLockEnabled: characterLockEnabled,
        },
      });

      clearInterval(progressInterval);

      if (error) throw error;

      if (data?.imageUrl) {
        // If character lock is enabled and we have a reference, validate similarity
        if (characterLockEnabled && referenceImage) {
          setPrompts(prev => prev.map(p =>
            p.id === promptItem.id
              ? { ...p, progress: 95 }
              : p
          ));

          toast.info(language === "vi" ? "Đang kiểm tra độ giống nhau..." : "Validating character similarity...");

          try {
            const { data: validationData, error: validationError } = await supabase.functions.invoke(
              "validate-character-similarity",
              {
                body: {
                  referenceImageUrl: referenceImage,
                  generatedImageUrl: data.imageUrl,
                },
              }
            );

            if (validationError) throw validationError;

            const similarityScore = validationData.similarity_score;
            const passed = validationData.passed;
            const recommendations = validationData.recommendations;
            const differences = validationData.differences || [];

            if (!passed) {
              // Check if we can retry
              const maxRetries = getMaxRetries();
              const strength = getPromptAdjustmentStrength();
              
              if (retryCount < maxRetries) {
                toast.warning(
                  language === "vi" 
                    ? `⚠️ Độ giống: ${similarityScore}% (cần ≥85%). Retry ${retryCount + 1}/${maxRetries} (${retryStrategy})...` 
                    : `⚠️ Similarity: ${similarityScore}% (need ≥85%). Retry ${retryCount + 1}/${maxRetries} (${retryStrategy})...`,
                  { duration: 5000 }
                );
                
                // Build prompt adjustment based on strategy and AI recommendations
                let promptAdjustment = "";
                
                if (recommendations) {
                  if (retryStrategy === 'aggressive') {
                    promptAdjustment = `CRITICAL RETRY ${retryCount + 1}/${maxRetries} - Previous attempt failed similarity check (${similarityScore}%):\n`;
                    promptAdjustment += `AI RECOMMENDATIONS: ${recommendations}\n`;
                    promptAdjustment += `DETECTED ISSUES: ${differences.slice(0, 3).join("; ")}\n`;
                    promptAdjustment += `\nYou MUST address these issues with ${strength} character preservation. Focus on:\n`;
                    
                    // Add specific instructions based on detected differences
                    if (differences.some((d: string) => d.toLowerCase().includes('face') || d.toLowerCase().includes('facial'))) {
                      promptAdjustment += `- PIXEL-PERFECT facial structure and features from reference\n`;
                    }
                    if (differences.some((d: string) => d.toLowerCase().includes('skin') || d.toLowerCase().includes('tone'))) {
                      promptAdjustment += `- EXACT skin tone and texture matching\n`;
                    }
                    if (differences.some((d: string) => d.toLowerCase().includes('hair'))) {
                      promptAdjustment += `- IDENTICAL hair color, style, and texture\n`;
                    }
                    if (differences.some((d: string) => d.toLowerCase().includes('eye'))) {
                      promptAdjustment += `- EXACT eye shape, color, and expression\n`;
                    }
                    
                    promptAdjustment += `\nThis is CRITICAL retry ${retryCount + 1}/${maxRetries}. PIXEL-PERFECT character consistency is MANDATORY.`;
                  } else {
                    // Conservative mode
                    promptAdjustment = `Retry ${retryCount + 1}/${maxRetries} - Previous similarity: ${similarityScore}%.\n`;
                    promptAdjustment += `Please improve: ${differences.slice(0, 2).join(", ")}.\n`;
                    promptAdjustment += `Focus on matching the reference image more ${strength}.\n`;
                    if (recommendations) {
                      promptAdjustment += `Suggestion: ${recommendations}`;
                    }
                  }
                }
                
                // Reset progress and retry with adjusted prompt
                setPrompts(prev => prev.map(p =>
                  p.id === promptItem.id
                    ? { ...p, progress: 0 }
                    : p
                ));
                
                // Small delay before retry
                await new Promise(resolve => setTimeout(resolve, 1000));
                
                // Recursive retry with adjusted prompt
                return generateSingleImage(promptItem, retryCount + 1, promptAdjustment);
              } else {
                // Max retries reached
                toast.error(
                  language === "vi" 
                    ? `❌ Đã thử ${maxRetries} lần (${retryStrategy}) nhưng không đạt ≥85%. Tốt nhất: ${similarityScore}%\n${differences.slice(0, 2).join("; ")}.\nThử ${retryStrategy === 'conservative' ? 'Aggressive' : 'Conservative'} mode?` 
                    : `❌ Failed after ${maxRetries} retries (${retryStrategy}). Best: ${similarityScore}%\n${differences.slice(0, 2).join("; ")}.\nTry ${retryStrategy === 'conservative' ? 'Aggressive' : 'Conservative'} mode?`,
                  { duration: 8000 }
                );
                
                setPrompts(prev => prev.map(p =>
                  p.id === promptItem.id
                    ? { ...p, isGenerating: false, progress: 0, imageUrl: null }
                    : p
                ));
                return;
              }
            }

            // Passed validation
            const retryMessage = retryCount > 0 
              ? (language === "vi" ? ` (sau ${retryCount} lần retry)` : ` (after ${retryCount} retry attempts)`)
              : "";
            
            toast.success(
              language === "vi" 
                ? `✓ Độ giống: ${similarityScore}% - Đạt yêu cầu!${retryMessage}` 
                : `✓ Similarity: ${similarityScore}% - Passed!${retryMessage}`,
              { duration: 4000 }
            );
          } catch (validationError: any) {
            console.error("Validation error:", validationError);
            toast.warning(
              language === "vi" 
                ? "Không thể kiểm tra độ giống, nhưng ảnh vẫn được tạo" 
                : "Could not validate similarity, but image was generated"
            );
          }
        }

        setPrompts(prev => prev.map(p =>
          p.id === promptItem.id
            ? { ...p, imageUrl: data.imageUrl, isGenerating: false, progress: 100 }
            : p
        ));
        
        if (!characterLockEnabled || !referenceImage) {
          toast.success(language === "vi" ? "Tạo ảnh thành công!" : "Image generated!");
        }
      }
    } catch (error: any) {
      console.error("Error generating image:", error);
      clearInterval(progressInterval);
      
      setPrompts(prev => prev.map(p =>
        p.id === promptItem.id
          ? { ...p, isGenerating: false, progress: 0 }
          : p
      ));

      if (error.message?.includes("429")) {
        toast.error(language === "vi" ? "Quá tải, vui lòng thử lại" : "Rate limit exceeded");
      } else if (error.message?.includes("402")) {
        toast.error(language === "vi" ? "Cần nạp credits" : "Payment required");
      } else {
        toast.error(language === "vi" ? "Không thể tạo ảnh" : "Failed to generate");
      }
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

    // Generate images sequentially
    for (const promptItem of ungenerated) {
      await generateSingleImage(promptItem);
      // Small delay between generations
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    setIsGeneratingAll(false);
    toast.success(
      language === "vi" 
        ? `Đã tạo ${ungenerated.length} ảnh` 
        : `Generated ${ungenerated.length} images`
    );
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
          {/* Reference Image Upload */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">
              {language === "vi" ? "Ảnh Tham Chiếu (Tùy chọn)" : "Reference Image (Optional)"}
            </Label>
            <div className="flex gap-2">
              {referenceImage ? (
                <div className="relative w-32 h-32 rounded-lg overflow-hidden border">
                  <img src={referenceImage} alt="Reference" className="w-full h-full object-cover" />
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
                        {language === "vi" ? "Upload ảnh" : "Upload image"}
                      </span>
                    </>
                  )}
                </label>
              )}
              {referenceImage && (
                <div className="flex-1 flex items-center">
                  <Badge variant="secondary" className="text-xs">
                    <ImageIcon className="w-3 h-3 mr-1" />
                    {language === "vi" ? "Tính nhất quán nhân vật được bật" : "Character consistency enabled"}
                  </Badge>
                </div>
              )}
            </div>
            {referenceImage && (
              <p className="text-xs text-muted-foreground">
                {language === "vi" 
                  ? "AI sẽ bảo toàn đặc điểm khuôn mặt từ ảnh tham chiếu trong tất cả các biến thể"
                  : "AI will preserve facial features from reference image in all variations"}
              </p>
            )}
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
                  ? "Khi bật, tất cả ảnh trong collection bắt buộc phải dùng ảnh tham chiếu này và AI sẽ từ chối bất kỳ ảnh nào không khớp với nhân vật."
                  : "When enabled, all images must use this reference and AI will reject any images that don't match the character."}
              </p>
              {characterLockEnabled && (
                <>
                  <Badge variant="default" className="text-xs">
                    <Lock className="w-3 h-3 mr-1" />
                    {language === "vi" ? "Chế độ khóa nhân vật đang bật" : "Character lock active"}
                  </Badge>
                  
                  {/* Retry Strategy Selector */}
                  <div className="space-y-3 mt-4 pt-4 border-t">
                    <Label className="text-sm font-medium">
                      {language === "vi" ? "Retry Strategy" : "Retry Strategy"}
                    </Label>
                    <RadioGroup 
                      value={retryStrategy} 
                      onValueChange={(value) => setRetryStrategy(value as 'conservative' | 'aggressive')}
                      className="flex flex-col gap-3"
                    >
                      <div className="flex items-start space-x-3 space-y-0">
                        <RadioGroupItem value="conservative" id="conservative" />
                        <div className="flex-1">
                          <Label htmlFor="conservative" className="cursor-pointer font-medium text-sm">
                            {language === "vi" ? "Conservative (1 retry)" : "Conservative (1 retry)"}
                          </Label>
                          <p className="text-xs text-muted-foreground mt-1">
                            {language === "vi" 
                              ? "Điều chỉnh prompt nhẹ nhàng. Tiết kiệm credits, phù hợp với reference image tốt."
                              : "Light prompt adjustments. Saves credits, suitable for good reference images."}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start space-x-3 space-y-0">
                        <RadioGroupItem value="aggressive" id="aggressive" />
                        <div className="flex-1">
                          <Label htmlFor="aggressive" className="cursor-pointer font-medium text-sm">
                            {language === "vi" ? "Aggressive (3 retries)" : "Aggressive (3 retries)"}
                          </Label>
                          <p className="text-xs text-muted-foreground mt-1">
                            {language === "vi" 
                              ? "Điều chỉnh prompt mạnh mẽ với yêu cầu PIXEL-PERFECT. Tốn nhiều credits hơn nhưng quality cao hơn."
                              : "Strong PIXEL-PERFECT prompt adjustments. Uses more credits but higher quality."}
                          </p>
                        </div>
                      </div>
                    </RadioGroup>
                  </div>
                </>
              )}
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
                  <Card key={promptItem.id} className="overflow-hidden">
                    <CardContent className="p-4">
                      <div className="flex gap-4">
                        {/* Image Preview */}
                        <div className="w-32 h-32 flex-shrink-0 rounded-lg overflow-hidden bg-muted border">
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
