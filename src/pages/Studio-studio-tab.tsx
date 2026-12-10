import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Upload, Wand2, Sparkles, Download, X, Globe, MapPin, Camera, Shirt, Smile, Paintbrush, AlertCircle, Heart, Users, RefreshCw, PlusCircle, Maximize2, SlidersHorizontal, LayoutGrid, Lock, Cpu, Share2 } from "lucide-react";
import { SocialShareButtons } from "@/components/SocialShareButtons";
import { toast } from "sonner";
import { compressImage } from "@/lib/imageUtils";
import { supabase } from "@/integrations/supabase/client";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FaceDetectionPreview } from "@/components/FaceDetectionPreview";
import { ImageComparisonSlider } from "@/components/ImageComparisonSlider";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useAdminCheck } from "@/hooks/useAdminCheck";

interface StudioTabProps {
  t: (key: string) => string;
  language: string;
  credits: any;
}

interface DetectedFace {
  id: string;
  box: { x: number; y: number; width: number; height: number };
  score: number;
  preserved: boolean;
}

type EditMode = 'remix' | 'remove' | 'add' | 'replace' | 'enhance';

export const StudioTab = ({ t, language, credits }: StudioTabProps) => {
  const { isAdmin } = useAdminCheck({ redirect: false });
  const [studioFaceImage, setStudioFaceImage] = useState<string | null>(null);
  const [quickPrompt, setQuickPrompt] = useState<string>('');
  const [viewMode, setViewMode] = useState<'result' | 'slider' | 'side-by-side'>('result');
  
  // Detailed Description fields
  const [theme, setTheme] = useState<string>('');
  const [context, setContext] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [action, setAction] = useState<string>('');
  const [outfit, setOutfit] = useState<string>('');
  const [emotion, setEmotion] = useState<string>('');
  const [removeObjects, setRemoveObjects] = useState<string>('');
  const [additionalObjects, setAdditionalObjects] = useState<string>('');
  const [replaceInstructions, setReplaceInstructions] = useState<string>('');
  const [preserveFace, setPreserveFace] = useState<boolean>(false);
  
  // Template examples for each mode
  const modeTemplates = {
    remix: [
      { label: "Phong cách anime", value: "Chuyển thành phong cách anime Nhật Bản với màu sắc rực rỡ" },
      { label: "Nhiếp ảnh chuyên nghiệp", value: "Chụp ảnh chân dung chuyên nghiệp trong studio với ánh sáng đẹp" },
      { label: "Phong cách Cyberpunk", value: "Chuyển thành phong cách cyberpunk với neon và công nghệ tương lai" },
      { label: "Tranh sơn dầu cổ điển", value: "Chuyển thành tranh sơn dầu phong cách cổ điển Châu Âu" }
    ],
    remove: [
      { label: "Xóa người phía sau", value: "Xóa tất cả người đứng phía sau trong khung hình" },
      { label: "Xóa vật dụng trên tay", value: "Xóa đồ vật đang cầm trên tay" },
      { label: "Xóa logo/chữ", value: "Xóa tất cả logo, chữ viết, watermark trong ảnh" },
      { label: "Xóa xe/phương tiện", value: "Xóa xe hơi, xe máy, phương tiện trong ảnh" }
    ],
    add: [
      { label: "Thêm chó cưng", value: "Thêm một chú chó Golden Retriever đang ngồi bên cạnh" },
      { label: "Thêm hoa trong tay", value: "Thêm bó hoa hồng đỏ trong tay nhân vật" },
      { label: "Thêm mèo", value: "Thêm một chú mèo tam thể đang nằm trên đùi" },
      { label: "Thêm kính mát", value: "Thêm kính mát phong cách aviator" }
    ],
    replace: [
      { label: "Thành Iron Man", value: "Thay nhân vật chính thành Iron Man với bộ giáp đỏ vàng" },
      { label: "Thành Người nhện", value: "Thay người trong ảnh thành Người nhện với bộ đồ đỏ xanh" },
      { label: "Thành Wonder Woman", value: "Thay nhân vật nữ thành Wonder Woman với trang phục chiến binh" },
      { label: "Nhiều nhân vật Marvel", value: "Thay người 1 → Iron Man, thay người 2 → Captain America, thay người 3 → Thor" }
    ],
    enhance: [
      { label: "Tăng cường tổng thể", value: "Tăng cường chất lượng ảnh tổng thể" },
      { label: "Làm sắc nét", value: "Làm sắc nét chi tiết ảnh" },
      { label: "Tối ưu màu sắc", value: "Tối ưu hóa màu sắc và độ tương phản" },
      { label: "Giảm nhiễu", value: "Giảm nhiễu và làm mịn ảnh" }
    ]
  };
  
  // Edit mode states
  const [editMode, setEditMode] = useState<EditMode | null>(null);
  const [showModeSelection, setShowModeSelection] = useState<boolean>(false);
  
  const [generatedPrompt, setGeneratedPrompt] = useState<string>('');
  const [results, setResults] = useState<string[]>([]);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [isCreatingImages, setIsCreatingImages] = useState(false);
  
  // Fullscreen state
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  
  // Model tracking for admin
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  
  const faceInputRef = useRef<HTMLInputElement>(null);

  const handleStudioFaceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const imageUrl = event.target?.result as string;
        const compressed = await compressImage(imageUrl, 0.9);
        setStudioFaceImage(compressed);
        setShowModeSelection(true); // Show mode selection immediately after upload
        toast.success(t('studio.imageUploaded'));
      };
      reader.readAsDataURL(file);
    } catch (error) {
      toast.error(t('studio.uploadFailed'));
    }
  };

  const handleModeSelect = (mode: EditMode) => {
    setEditMode(mode);
    setShowModeSelection(false);
    
    // Auto-configure preserveFace based on mode
    // For remix and enhance, we ALWAYS want to preserve the face
    if (mode === 'remix' || mode === 'enhance') {
      setPreserveFace(true); // Always preserve face for remix/enhance
    } else {
      setPreserveFace(true); // Default to true for all modes
    }
  };

  const handleTemplateClick = (templateValue: string) => {
    if (editMode === 'remix') {
      setQuickPrompt(templateValue);
    } else if (editMode === 'remove') {
      setRemoveObjects(templateValue);
    } else if (editMode === 'add') {
      setAdditionalObjects(templateValue);
    } else if (editMode === 'replace') {
      setReplaceInstructions(templateValue);
    }
  };

  const handleGenerateSuggestion = async () => {
    if (!quickPrompt.trim()) {
      toast.error(t('studio.enterQuickPrompt'));
      return;
    }
    
    setIsGeneratingPrompt(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập");
        return;
      }

      const metadata = {
        quickPrompt,
        theme,
        context,
        location,
        action,
        outfit,
        emotion,
        removeObjects,
        additionalObjects,
        preserveFace
      };

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          operation: 'generate-studio-suggestion',
          metadata,
          language
        },
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Failed to generate suggestion');
      }

      setGeneratedPrompt(data.prompt);
      toast.success(t('studio.suggestionGenerated'));
      await credits.refetch();
    } catch (error: any) {
      console.error('Generate suggestion error:', error);
      toast.error(error.message || t('studio.suggestionFailed'));
    } finally {
      setIsGeneratingPrompt(false);
    }
  };

  const handleGeneratePrompt = async () => {
    if (!studioFaceImage) {
      toast.error(t('studio.uploadFaceFirst'));
      return;
    }
    
    setIsGeneratingPrompt(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập");
        return;
      }

      const metadata = {
        quickPrompt,
        theme,
        context,
        location,
        action,
        outfit,
        emotion,
        removeObjects,
        additionalObjects,
        replaceInstructions,
        preserveFace,
        editMode
      };

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: studioFaceImage,
          operation: 'generate-studio-prompt',
          metadata,
          language
        },
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Failed to generate prompt');
      }

      setGeneratedPrompt(data.prompt);
      toast.success(t('studio.promptGenerated'));
      await credits.refetch();
    } catch (error: any) {
      console.error('Generate prompt error:', error);
      toast.error(error.message || t('studio.promptGenerationFailed'));
    } finally {
      setIsGeneratingPrompt(false);
    }
  };

  const handleCreateImages = async (count: 1 | 3) => {
    if (!studioFaceImage) {
      toast.error(t('studio.uploadFaceFirst'));
      return;
    }

    if (!generatedPrompt) {
      toast.error(t('studio.generatePromptFirst'));
      return;
    }
    
    setIsCreatingImages(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập");
        return;
      }

      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: studioFaceImage,
          operation: 'create-studio-images',
          prompt: generatedPrompt,
          count,
          language,
          metadata: {
            preserveFace,
            editMode,
            replaceInstructions
          }
        },
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Failed to create images');
      }

      setResults(data.images);
      setModelUsed(data.modelUsed || null);
      toast.success(t('studio.imagesCreated').replace('{count}', count.toString()));
      await credits.refetch();
    } catch (error: any) {
      console.error('Create images error:', error);
      toast.error(error.message || t('studio.imageCreationFailed'));
    } finally {
      setIsCreatingImages(false);
    }
  };

  const handleDownloadImage = async (imageUrl: string, index: number) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `studio-result-${index + 1}.png`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(t('studio.downloadSuccess'));
    } catch (error) {
      console.error('Download error:', error);
      toast.error(t('studio.downloadFailed'));
    }
  };

  const handleRegenerateImage = () => {
    if (!generatedPrompt) {
      toast.error(t('studio.noPromptToRegenerate'));
      return;
    }
    handleCreateImages(1);
  };

  const handleCreateNewImage = () => {
    setStudioFaceImage(null);
    setShowModeSelection(false);
    setEditMode(null);
    setTheme('');
    setContext('');
    setRemoveObjects('');
    setAdditionalObjects('');
    setReplaceInstructions('');
    setGeneratedPrompt('');
    setResults([]);
    toast.success(t('studio.resetSuccess'));
  };

  const handleCreateImagesDirectly = async (count: 1 | 3) => {
    if (!studioFaceImage) {
      toast.error(t('studio.uploadFaceFirst'));
      return;
    }
    
    setIsGeneratingPrompt(true);
    setIsCreatingImages(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Vui lòng đăng nhập");
        return;
      }

      // Step 1: Generate prompt
      const metadata = {
        quickPrompt,
        theme,
        context,
        location,
        action,
        outfit,
        emotion,
        removeObjects,
        additionalObjects,
        replaceInstructions,
        preserveFace,
        editMode
      };

      const { data: promptData, error: promptError } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: studioFaceImage,
          operation: 'generate-studio-prompt',
          metadata,
          language
        },
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (promptError || promptData?.error) {
        throw new Error(promptData?.error || promptError?.message || 'Failed to generate prompt');
      }

      const generatedPromptText = promptData.prompt;
      setGeneratedPrompt(generatedPromptText);
      
      setIsGeneratingPrompt(false);

      // Step 2: Create images with the generated prompt
      const { data: imagesData, error: imagesError } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: studioFaceImage,
          operation: 'create-studio-images',
          prompt: generatedPromptText,
          count,
          language,
          metadata: {
            preserveFace,
            editMode,
            replaceInstructions
          }
        },
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (imagesError || imagesData?.error) {
        throw new Error(imagesData?.error || imagesError?.message || 'Failed to create images');
      }

      setResults(imagesData.images);
      toast.success(t('studio.imagesCreated').replace('{count}', count.toString()));
      await credits.refetch();
    } catch (error: any) {
      console.error('Create images directly error:', error);
      toast.error(error.message || t('studio.imageCreationFailed'));
    } finally {
      setIsGeneratingPrompt(false);
      setIsCreatingImages(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Language Selector */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">{t('studio.title')}</h2>
        <LanguageSelector />
      </div>

      {/* Quick Guide */}
      <Card className="p-6 bg-gradient-to-br from-primary/5 to-accent/5">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Sparkles className="w-5 h-5" />
          {t('studio.quickGuide')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="flex items-start gap-3">
            <div className="bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 mt-0.5">1</div>
            <p className="text-muted-foreground">{t('studio.step1')}</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 mt-0.5">2</div>
            <p className="text-muted-foreground">{t('studio.step2')}</p>
          </div>
          <div className="flex items-start gap-3">
            <div className="bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 mt-0.5">3</div>
            <p className="text-muted-foreground">{t('studio.step3')}</p>
          </div>
        </div>
      </Card>

      {/* Section 1: Upload Face Image */}
      <div>
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Upload className="w-5 h-5" />
            {t('studio.uploadFaceImage')}
          </h3>
          <div>
            <input
              ref={faceInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleStudioFaceUpload}
            />
            <div
              onClick={() => faceInputRef.current?.click()}
              className="cursor-pointer border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary transition-colors"
            >
              {studioFaceImage ? (
                <div className="relative inline-block">
                  <img src={studioFaceImage} alt="Face" className="max-h-64 rounded-lg" />
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute -top-2 -right-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      setStudioFaceImage(null);
                    }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <Upload className="w-12 h-12 mx-auto text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">{t('studio.clickToUpload')}</p>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Mode Selection UI */}
      {showModeSelection && (
        <Card className="p-8">
          <h3 className="text-2xl font-bold mb-3 text-center">{t('studio.selectMode')}</h3>
          <p className="text-sm text-muted-foreground mb-8 text-center">{t('studio.selectModeDesc')}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card 
              className="cursor-pointer hover:border-primary transition-all hover:shadow-lg group border-2 p-6"
              onClick={() => handleModeSelect('remix')}
            >
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <span className="text-5xl">🎨</span>
                </div>
                <h4 className="text-xl font-bold mb-2">{t('studio.modeRemix')}</h4>
                <p className="text-sm text-muted-foreground">{t('studio.modeRemixDesc')}</p>
              </div>
            </Card>

            <Card 
              className="cursor-pointer hover:border-destructive transition-all hover:shadow-lg group border-2 p-6"
              onClick={() => handleModeSelect('remove')}
            >
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-destructive/10 flex items-center justify-center group-hover:bg-destructive/20 transition-colors">
                  <span className="text-5xl">🗑️</span>
                </div>
                <h4 className="text-xl font-bold mb-2">{t('studio.modeRemove')}</h4>
                <p className="text-sm text-muted-foreground">{t('studio.modeRemoveDesc')}</p>
              </div>
            </Card>

            <Card 
              className="cursor-pointer hover:border-green-500 transition-all hover:shadow-lg group border-2 p-6"
              onClick={() => handleModeSelect('add')}
            >
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-green-500/10 flex items-center justify-center group-hover:bg-green-500/20 transition-colors">
                  <span className="text-5xl">➕</span>
                </div>
                <h4 className="text-xl font-bold mb-2">{t('studio.modeAdd')}</h4>
                <p className="text-sm text-muted-foreground">{t('studio.modeAddDesc')}</p>
              </div>
            </Card>

            <Card 
              className="cursor-pointer hover:border-blue-500 transition-all hover:shadow-lg group border-2 p-6"
              onClick={() => handleModeSelect('replace')}
            >
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-blue-500/10 flex items-center justify-center group-hover:bg-blue-500/20 transition-colors">
                  <span className="text-5xl">🔄</span>
                </div>
                <h4 className="text-xl font-bold mb-2">{t('studio.modeReplace')}</h4>
                <p className="text-sm text-muted-foreground">{t('studio.modeReplaceDesc')}</p>
              </div>
            </Card>

            <Card 
              className="cursor-pointer hover:border-yellow-500 transition-all hover:shadow-lg group border-2 p-6 md:col-span-2"
              onClick={() => handleModeSelect('enhance')}
            >
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-yellow-500/10 flex items-center justify-center group-hover:bg-yellow-500/20 transition-colors">
                  <span className="text-5xl">✨</span>
                </div>
                <h4 className="text-xl font-bold mb-2">{t('studio.modeEnhance')}</h4>
                <p className="text-sm text-muted-foreground">{t('studio.modeEnhanceDesc')}</p>
              </div>
            </Card>
          </div>
        </Card>
      )}

      {/* Section 2 & 3: Only show after mode selection */}
      {studioFaceImage && editMode && (
        <>
          {/* Face Lock Indicator */}
          {preserveFace && (
            <Alert className="bg-primary/10 border-primary/30">
              <Lock className="h-4 w-4 text-primary" />
              <AlertDescription className="text-sm text-primary font-medium">
                {language === 'vi' 
                  ? "🔒 Chế độ giữ khuôn mặt đang BẬT - Ảnh sẽ giữ nguyên khuôn mặt từ ảnh bạn tải lên" 
                  : "🔒 Face Lock Mode ON - Generated image will preserve your face"}
              </AlertDescription>
            </Alert>
          )}
          
          {/* Section 2: Detailed Description - Dynamic based on mode */}
          <Card className="p-6 bg-gradient-to-br from-accent/5 to-primary/5">
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <Paintbrush className="w-5 h-5" />
              {editMode === 'remix' && t('studio.detailedDescription')}
              {editMode === 'remove' && t('studio.modeRemove')}
              {editMode === 'add' && t('studio.modeAdd')}
              {editMode === 'replace' && t('studio.modeReplace')}
              {editMode === 'enhance' && t('studio.modeEnhance')}
            </h3>
            <p className="text-sm text-muted-foreground mb-4 italic">
              {editMode === 'remix' && t('studio.fillOnlyWhenNeeded')}
              {editMode === 'remove' && t('studio.modeRemoveDesc')}
              {editMode === 'add' && t('studio.modeAddDesc')}
              {editMode === 'replace' && t('studio.modeReplaceDesc')}
            </p>

            {/* Template Examples */}
            {editMode && modeTemplates[editMode] && (
              <div className="mb-6 p-4 bg-primary/5 rounded-lg border border-primary/20">
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  {t('studio.templateSuggestions')}
                </h4>
                <div className="flex flex-wrap gap-2">
                  {modeTemplates[editMode].map((template, idx) => (
                    <Button
                      key={idx}
                      variant="outline"
                      size="sm"
                      onClick={() => handleTemplateClick(template.value)}
                      className="text-xs hover:bg-primary hover:text-primary-foreground transition-colors"
                    >
                      {template.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Remix Mode - All fields */}
              {editMode === 'remix' && (
                <>
                  <div className="md:col-span-2">
                    <label className="text-sm font-bold mb-2 block flex items-center gap-2">
                      <Wand2 className="w-4 h-4 text-primary" />
                      {t('studio.quickPrompt')}
                    </label>
                    <Textarea
                      value={quickPrompt}
                      onChange={(e) => setQuickPrompt(e.target.value)}
                      placeholder={t('studio.quickPromptPlaceholder')}
                      className="min-h-[100px] form-input-glow"
                    />
                    <p className="text-sm text-muted-foreground mt-2">
                      {t('studio.quickPromptHelper')}
                    </p>
                  </div>

                  <div>
                    <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                      <Globe className="w-4 h-4" />
                      {t('studio.theme')}
                    </label>
                    <Input
                      value={theme}
                      onChange={(e) => setTheme(e.target.value)}
                      placeholder={t('studio.themePlaceholder')}
                      className="form-input-glow"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                      <Heart className="w-4 h-4" />
                      {t('studio.context')}
                    </label>
                    <Input
                      value={context}
                      onChange={(e) => setContext(e.target.value)}
                      placeholder={t('studio.contextPlaceholder')}
                      className="form-input-glow"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      {t('studio.location')}
                    </label>
                    <Input
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={t('studio.locationPlaceholder')}
                      className="form-input-glow"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                      <Camera className="w-4 h-4" />
                      {t('studio.action')}
                    </label>
                    <Input
                      value={action}
                      onChange={(e) => setAction(e.target.value)}
                      placeholder={t('studio.actionPlaceholder')}
                      className="form-input-glow"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                      <Shirt className="w-4 h-4" />
                      {t('studio.outfit')}
                    </label>
                    <Input
                      value={outfit}
                      onChange={(e) => setOutfit(e.target.value)}
                      placeholder={t('studio.outfitPlaceholder')}
                      className="form-input-glow"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                      <Smile className="w-4 h-4" />
                      {t('studio.emotion')}
                    </label>
                    <Input
                      value={emotion}
                      onChange={(e) => setEmotion(e.target.value)}
                      placeholder={t('studio.emotionPlaceholder')}
                      className="form-input-glow"
                    />
                  </div>
                </>
              )}

              {/* Remove Mode - Only removeObjects field */}
              {editMode === 'remove' && (
                <div className="md:col-span-2">
                  <label className="text-sm font-bold mb-2 block flex items-center gap-2">
                    <X className="w-4 h-4 text-destructive" />
                    {t('studio.removeObjects')} *
                  </label>
                  <Textarea
                    value={removeObjects}
                    onChange={(e) => setRemoveObjects(e.target.value)}
                    placeholder={t('studio.removeObjectsPlaceholder')}
                    className="h-32 form-input-glow"
                  />
                  <p className="text-sm text-muted-foreground mt-2 italic">
                    {t('studio.removeObjectsHint')}
                  </p>
                </div>
              )}

              {/* Add Mode - Only additionalObjects field */}
              {editMode === 'add' && (
                <div className="md:col-span-2">
                  <label className="text-sm font-bold mb-2 block flex items-center gap-2">
                    <Heart className="w-4 h-4 text-primary" />
                    {t('studio.additionalObjects')} *
                  </label>
                  <Textarea
                    value={additionalObjects}
                    onChange={(e) => setAdditionalObjects(e.target.value)}
                    placeholder={t('studio.additionalObjectsPlaceholder')}
                    className="h-32 form-input-glow"
                  />
                  <p className="text-sm text-muted-foreground mt-2 italic">
                    {t('studio.additionalObjectsHint')}
                  </p>
                </div>
              )}

              {/* Replace Mode - single replaceInstructions field */}
              {editMode === 'replace' && (
                <div className="md:col-span-2">
                  <label className="text-sm font-bold mb-2 block flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {t('studio.replaceInstructions')} *
                  </label>
                  <Textarea
                    value={replaceInstructions}
                    onChange={(e) => setReplaceInstructions(e.target.value)}
                    placeholder="VD: 'thay người đàn ông bên trái thành Người nhện' hoặc 'thay người 1 → Iron Man, thay người 2 → Captain America'"
                    className="h-32 form-input-glow"
                  />
                  <p className="text-sm text-muted-foreground mt-2 italic">
                    {t('studio.replaceInstructionsDesc')}
                  </p>
                </div>
              )}

              {/* Enhance Mode - No specific fields, just description */}
              {editMode === 'enhance' && (
                <div className="md:col-span-2">
                  <Alert>
                    <Sparkles className="w-4 h-4" />
                    <AlertDescription>
                      {t('studio.enhanceDescription')}
                    </AlertDescription>
                  </Alert>
                </div>
              )}
            </div>

            {/* Create Image Buttons */}
            <div className="mt-6 space-y-3">
              <Button
                onClick={() => handleCreateImagesDirectly(1)}
                disabled={!studioFaceImage || isGeneratingPrompt || isCreatingImages}
                size="lg"
                className="w-full bg-cta text-cta-foreground hover:bg-cta/90 shadow-glow font-semibold text-base py-6"
              >
                {isGeneratingPrompt ? (
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>{t('studio.generating')}</span>
                    <span className="text-sm opacity-80">(~5-10s)</span>
                  </div>
                ) : isCreatingImages ? (
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>{t('studio.creating')}</span>
                    <span className="text-sm opacity-80">(~30-60s)</span>
                  </div>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    {t('studio.createImage')}
                  </>
                )}
              </Button>
              
              <Button
                onClick={() => handleCreateImagesDirectly(3)}
                disabled={!studioFaceImage || isGeneratingPrompt || isCreatingImages}
                size="lg"
                variant="outline"
                className="w-full font-semibold text-base py-6"
              >
                {isGeneratingPrompt ? (
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>{t('studio.generating')}</span>
                    <span className="text-sm opacity-70">(~5-10s)</span>
                  </div>
                ) : isCreatingImages ? (
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="w-4 h-4 animate-pulse" />
                    <span>{t('studio.creating')}</span>
                    <span className="text-sm opacity-70">(~90-180s)</span>
                  </div>
                ) : (
                  <>
                    <LayoutGrid className="w-4 h-4 mr-2" />
                    Tạo 3 ảnh cùng lúc
                  </>
                )}
              </Button>
            </div>
          </Card>
        </>
      )}

      {/* Results */}
      {results.length > 0 && (
        <Card className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">{t('studio.results')}</h3>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={viewMode === 'result' ? 'default' : 'outline'}
                onClick={() => setViewMode('result')}
              >
                Result
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'side-by-side' ? 'default' : 'outline'}
                onClick={() => setViewMode('side-by-side')}
              >
                <LayoutGrid className="w-4 h-4 mr-2" />
                Side-by-Side
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'slider' ? 'default' : 'outline'}
                onClick={() => setViewMode('slider')}
              >
                <SlidersHorizontal className="w-4 h-4 mr-2" />
                Slider
              </Button>
            </div>
          </div>
          <div className={`grid gap-4 ${viewMode === 'result' ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1'}`}>
            {results.map((imageUrl, index) => (
              <div key={index} className="space-y-2">
                {studioFaceImage && (
                  <div className="relative group">
                    {viewMode === 'result' ? (
                      <>
                        {/* Default view - result image only */}
                        <img 
                          src={imageUrl} 
                          alt="Result" 
                          className="w-full h-auto rounded-lg border border-border transition-opacity group-hover:opacity-0"
                        />
                        
                        {/* Hover view - before/after comparison */}
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          <ImageComparisonSlider
                            beforeImage={studioFaceImage}
                            afterImage={imageUrl}
                            beforeLabel={t('studio.original') || "Ảnh gốc"}
                            afterLabel={t('studio.result') || "Kết quả"}
                          />
                        </div>
                        
                        <Button
                          size="icon"
                          variant="secondary"
                          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10"
                          onClick={() => setFullscreenImage(imageUrl)}
                        >
                          <Maximize2 className="w-4 h-4" />
                        </Button>
                      </>
                    ) : viewMode === 'slider' ? (
                      <>
                        <ImageComparisonSlider
                          beforeImage={studioFaceImage}
                          afterImage={imageUrl}
                          beforeLabel={t('studio.original') || "Ảnh gốc"}
                          afterLabel={t('studio.result') || "Kết quả"}
                        />
                        <Button
                          size="icon"
                          variant="secondary"
                          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => setFullscreenImage(imageUrl)}
                        >
                          <Maximize2 className="w-4 h-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-2">
                            <div className="text-xs font-medium text-center text-muted-foreground">
                              {t('studio.original') || "Ảnh gốc"}
                            </div>
                            <img 
                              src={studioFaceImage} 
                              alt="Original" 
                              className="w-full h-auto rounded-lg border border-border"
                            />
                          </div>
                          <div className="space-y-2">
                            <div className="text-xs font-medium text-center text-muted-foreground">
                              {t('studio.result') || "Kết quả"}
                            </div>
                            <img 
                              src={imageUrl} 
                              alt="Result" 
                              className="w-full h-auto rounded-lg border border-border"
                            />
                          </div>
                        </div>
                        <Button
                          size="icon"
                          variant="secondary"
                          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => setFullscreenImage(imageUrl)}
                        >
                          <Maximize2 className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() => handleDownloadImage(imageUrl, index)}
                    className="flex-1"
                    size="sm"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    {t('studio.download')}
                  </Button>
                  <SocialShareButtons 
                    imageUrl={imageUrl} 
                    prompt={generatedPrompt}
                    variant="dropdown"
                    size="sm"
                  />
                  <Button
                    onClick={handleRegenerateImage}
                    variant="outline"
                    className="flex-1"
                    size="sm"
                    disabled={isCreatingImages}
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    {t('studio.regenerate')}
                  </Button>
                  <Button
                    onClick={handleCreateNewImage}
                    variant="secondary"
                    className="flex-1"
                    size="sm"
                  >
                    <PlusCircle className="w-4 h-4 mr-2" />
                    {t('studio.createNew')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
          
          {/* Admin-only: Model info display */}
          {isAdmin && modelUsed && (
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground border border-border/50">
              <Cpu className="w-4 h-4" />
              <span className="font-medium">Model đang sử dụng:</span>
              <Badge variant="secondary" className="text-xs font-mono">
                {modelUsed}
              </Badge>
            </div>
          )}
        </Card>
      )}

      {/* Fullscreen Dialog */}
      <Dialog open={!!fullscreenImage} onOpenChange={() => setFullscreenImage(null)}>
        <DialogContent className="max-w-[95vw] max-h-[95vh] w-full h-full p-0">
          <div className="relative w-full h-full flex items-center justify-center bg-black/95">
            <div className="absolute top-4 right-16 z-50 flex gap-2">
              <Button
                size="sm"
                variant={viewMode === 'result' ? 'default' : 'outline'}
                onClick={() => setViewMode('result')}
                className="text-white"
              >
                Result
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'side-by-side' ? 'default' : 'outline'}
                onClick={() => setViewMode('side-by-side')}
                className="text-white"
              >
                <LayoutGrid className="w-4 h-4 mr-2" />
                Side-by-Side
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'slider' ? 'default' : 'outline'}
                onClick={() => setViewMode('slider')}
                className="text-white"
              >
                <SlidersHorizontal className="w-4 h-4 mr-2" />
                Slider
              </Button>
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="absolute top-4 right-4 z-50 text-white hover:bg-white/20"
              onClick={() => setFullscreenImage(null)}
            >
              <X className="w-6 h-6" />
            </Button>
            {fullscreenImage && studioFaceImage && (
              <div className="w-full h-full p-8">
                {viewMode === 'slider' ? (
                  <ImageComparisonSlider
                    beforeImage={studioFaceImage}
                    afterImage={fullscreenImage}
                    beforeLabel={t('studio.original') || "Ảnh gốc"}
                    afterLabel={t('studio.result') || "Kết quả"}
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 h-full overflow-auto">
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-center text-white">
                        {t('studio.original') || "Ảnh gốc"}
                      </div>
                      <img 
                        src={studioFaceImage} 
                        alt="Original" 
                        className="w-full h-auto rounded-lg border border-white/20 object-contain max-h-[80vh]"
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-center text-white">
                        {t('studio.result') || "Kết quả"}
                      </div>
                      <img 
                        src={fullscreenImage} 
                        alt="Result" 
                        className="w-full h-auto rounded-lg border border-white/20 object-contain max-h-[80vh]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
