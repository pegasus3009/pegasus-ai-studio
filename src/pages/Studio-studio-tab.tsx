import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Upload, Wand2, Sparkles, Download, X, Globe, MapPin, Camera, Shirt, Smile, Paintbrush, AlertCircle, Heart, Users } from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/imageUtils";
import { supabase } from "@/integrations/supabase/client";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FaceDetectionPreview } from "@/components/FaceDetectionPreview";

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

export const StudioTab = ({ t, language, credits }: StudioTabProps) => {
  const [studioFaceImage, setStudioFaceImage] = useState<string | null>(null);
  const [quickPrompt, setQuickPrompt] = useState<string>('');
  
  // Detailed Description fields
  const [theme, setTheme] = useState<string>('');
  const [context, setContext] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [action, setAction] = useState<string>('');
  const [outfit, setOutfit] = useState<string>('');
  const [emotion, setEmotion] = useState<string>('');
  const [removeObjects, setRemoveObjects] = useState<string>('');
  const [additionalObjects, setAdditionalObjects] = useState<string>('');
  const [preserveFace, setPreserveFace] = useState<boolean>(false);
  
  // Face detection states
  const [showFaceDetection, setShowFaceDetection] = useState<boolean>(false);
  const [detectedFaces, setDetectedFaces] = useState<DetectedFace[]>([]);
  
  const [generatedPrompt, setGeneratedPrompt] = useState<string>('');
  const [results, setResults] = useState<string[]>([]);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [isCreatingImages, setIsCreatingImages] = useState(false);
  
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
        setShowFaceDetection(true); // Show face detection after upload
        toast.success(t('studio.imageUploaded'));
      };
      reader.readAsDataURL(file);
    } catch (error) {
      toast.error(t('studio.uploadFailed'));
    }
  };

  const handleFaceDetectionConfirm = (faces: DetectedFace[]) => {
    setDetectedFaces(faces);
    setShowFaceDetection(false);
    toast.success("Đã xác nhận lựa chọn người");
  };

  const handleFaceDetectionCancel = () => {
    setShowFaceDetection(false);
    setStudioFaceImage(null);
    setDetectedFaces([]);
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
        preserveFace,
        detectedFaces: detectedFaces.length > 0 ? detectedFaces : undefined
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
            detectedFaces: detectedFaces.length > 0 ? detectedFaces : undefined
          }
        },
        headers: { Authorization: `Bearer ${session.access_token}` }
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Failed to create images');
      }

      setResults(data.images);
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
      toast.error(t('studio.downloadFailed'));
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
                      setDetectedFaces([]);
                    }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                  {detectedFaces.length > 0 && (
                    <div className="absolute bottom-2 left-2 right-2">
                      <div className="bg-background/90 backdrop-blur-sm rounded-lg p-2 flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        <span className="text-sm font-medium">
                          {detectedFaces.filter(f => f.preserved).length}/{detectedFaces.length} người được giữ nguyên
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowFaceDetection(true);
                          }}
                        >
                          Chỉnh sửa
                        </Button>
                      </div>
                    </div>
                  )}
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

      {/* Face Detection Preview */}
      {showFaceDetection && studioFaceImage && (
        <FaceDetectionPreview
          imageUrl={studioFaceImage}
          onConfirm={handleFaceDetectionConfirm}
          onCancel={handleFaceDetectionCancel}
          preserveFace={preserveFace}
        />
      )}

      {/* Section 2 & 3: Only show after image upload */}
      {studioFaceImage && (
        <>
          {/* Section 2: Detailed Description */}
          <Card className="p-6 bg-gradient-to-br from-accent/5 to-primary/5">
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <Paintbrush className="w-5 h-5" />
              {t('studio.detailedDescription')}
            </h3>
            <p className="text-sm text-muted-foreground mb-4 italic">
              {t('studio.fillOnlyWhenNeeded')}
            </p>
            
            {/* Preserve Face Option */}
            <div className="mb-6 p-4 bg-primary/5 rounded-lg border border-primary/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Smile className="w-5 h-5 text-primary" />
                  <div>
                    <Label htmlFor="preserve-face" className="text-sm font-bold cursor-pointer">
                      Giữ nguyên toàn bộ khuôn mặt nhân vật
                    </Label>
                    <p className="text-xs text-muted-foreground mt-1">
                      Khóa không thay đổi đường nét cơ bản của khuôn mặt, phù hợp với ảnh có nhiều người
                    </p>
                  </div>
                </div>
                <Switch
                  id="preserve-face"
                  checked={preserveFace}
                  onCheckedChange={setPreserveFace}
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                <div className="md:col-span-2">
                  <label className="text-sm font-bold mb-2 block flex items-center gap-2">
                    <X className="w-4 h-4 text-destructive" />
                    Xóa đối tượng (Người, thú cưng, đồ vật)
                  </label>
                  <Textarea
                    value={removeObjects}
                    onChange={(e) => setRemoveObjects(e.target.value)}
                    placeholder='Ví dụ: "xóa con mèo ra khỏi khung hình" hoặc "xóa cô gái ngoài cùng bên phải"'
                    className="form-input-glow min-h-[80px]"
                  />
                  <p className="text-xs text-muted-foreground mt-1 italic">
                    Mô tả chi tiết đối tượng cần xóa để AI xử lý chính xác hơn
                  </p>
                </div>
                <div className="md:col-span-2">
                  <label className="text-sm font-bold mb-2 block flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    {t('studio.additionalObjects')}
                  </label>
                  <Textarea
                    value={additionalObjects}
                    onChange={(e) => setAdditionalObjects(e.target.value)}
                    placeholder={t('studio.additionalObjectsPlaceholder')}
                    className="form-input-glow min-h-[80px]"
                  />
                  <p className="text-xs text-muted-foreground mt-1 italic">
                    {t('studio.additionalObjectsHint')}
                  </p>
                </div>
              </div>
          </Card>

          {/* Section 3: Generate Final Prompt */}
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4">{t('studio.finalPromptSection')}</h3>
            <div className="space-y-4">
              <Button 
                onClick={handleGeneratePrompt} 
                disabled={!studioFaceImage || isGeneratingPrompt}
                className="w-full btn-glow-purple btn-hover-lift"
                size="lg"
              >
                {isGeneratingPrompt ? (
                  <>{t('studio.generating')}</>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4 mr-2" />
                    {t('studio.generatePrompt')}
                  </>
                )}
              </Button>
              
              <div>
                <label className="text-sm font-medium mb-2 block">{t('studio.generatedPrompt')}</label>
                <Textarea
                  value={generatedPrompt}
                  onChange={(e) => setGeneratedPrompt(e.target.value)}
                  placeholder={t('studio.generatedPromptPlaceholder')}
                  rows={8}
                  className="form-input-glow"
                />
              </div>
            </div>
          </Card>

          {/* Action Button */}
          <Button
            onClick={() => handleCreateImages(1)}
            disabled={!generatedPrompt || isCreatingImages}
            size="lg"
            className="w-full bg-cta text-cta-foreground hover:bg-cta/90 shadow-glow font-semibold text-base py-6"
          >
            {isCreatingImages ? (
              <>{t('studio.creating')}</>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                {t('studio.create1Image')}
              </>
            )}
          </Button>
        </>
      )}

      {/* Results */}
      {results.length > 0 && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">{t('studio.results')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {results.map((imageUrl, index) => (
              <div key={index} className="space-y-2">
                <img src={imageUrl} alt={`Result ${index + 1}`} className="w-full rounded-lg" />
                <Button
                  onClick={() => handleDownloadImage(imageUrl, index)}
                  className="w-full"
                  size="sm"
                >
                  <Download className="w-4 h-4 mr-2" />
                  {t('studio.download')}
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
