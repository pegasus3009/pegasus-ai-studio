import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, Wand2, Sparkles, Download, X, User, Frame, Mountain, Palette, UserCircle, Shirt, Heart, Globe, MapPin, Camera, Shirt as ShirtIcon, Smile, Paintbrush, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/imageUtils";
import { supabase } from "@/integrations/supabase/client";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface StudioTabProps {
  t: (key: string) => string;
  language: string;
  credits: any;
}

export const StudioTab = ({ t, language, credits }: StudioTabProps) => {
  const [studioFaceImage, setStudioFaceImage] = useState<string | null>(null);
  const [gender, setGender] = useState<string>('male');
  const [framing, setFraming] = useState<string>('portrait');
  const [backgroundFocus, setBackgroundFocus] = useState<string>('');
  const [hairstyle, setHairstyle] = useState<string>('');
  const [body, setBody] = useState<string>('');
  const [quickPrompt, setQuickPrompt] = useState<string>('');
  
  // Detailed Description fields
  const [theme, setTheme] = useState<string>('');
  const [context, setContext] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [action, setAction] = useState<string>('');
  const [outfit, setOutfit] = useState<string>('');
  const [emotion, setEmotion] = useState<string>('');
  const [style, setStyle] = useState<string>('');
  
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
        toast.success(t('studio.imageUploaded'));
      };
      reader.readAsDataURL(file);
    } catch (error) {
      toast.error(t('studio.uploadFailed'));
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
        gender,
        framing,
        backgroundFocus,
        hairstyle,
        body,
        quickPrompt,
        theme,
        context,
        location,
        action,
        outfit,
        emotion,
        style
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
        gender,
        framing,
        backgroundFocus,
        hairstyle,
        body,
        quickPrompt,
        theme,
        context,
        location,
        action,
        outfit,
        emotion,
        style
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
          language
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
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
          <div className="flex items-start gap-3">
            <div className="bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 mt-0.5">4</div>
            <p className="text-muted-foreground">{t('studio.step4')}</p>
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
          
          {studioFaceImage && (
            <Alert className="mt-4">
              <AlertCircle className="h-4 h-4" />
              <AlertDescription>
                {t('studio.aspectRatioWarning')}
              </AlertDescription>
            </Alert>
          )}
        </Card>
      </div>

      {/* Section 2: Basic Setup */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <User className="w-5 h-5" />
          {t('studio.basicSetup')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="text-sm font-medium mb-2 block flex items-center gap-2">
              <User className="w-4 h-4" />
              {t('studio.gender')}
            </label>
            <Select value={gender} onValueChange={setGender}>
              <SelectTrigger className="form-input-glow">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="male">{t('studio.male')}</SelectItem>
                <SelectItem value="female">{t('studio.female')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block flex items-center gap-2">
              <Frame className="w-4 h-4" />
              {t('studio.framing')}
            </label>
            <Select value={framing} onValueChange={setFraming}>
              <SelectTrigger className="form-input-glow">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="portrait">{t('studio.portrait')}</SelectItem>
                <SelectItem value="half-body">{t('studio.halfBody')}</SelectItem>
                <SelectItem value="full-body">{t('studio.fullBody')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block flex items-center gap-2">
              <Mountain className="w-4 h-4" />
              {t('studio.backgroundFocus')}
            </label>
            <Input
              value={backgroundFocus}
              onChange={(e) => setBackgroundFocus(e.target.value)}
              placeholder={t('studio.backgroundPlaceholder')}
              className="form-input-glow"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block flex items-center gap-2">
              <Palette className="w-4 h-4" />
              {t('studio.hairstyle')}
            </label>
            <Input
              value={hairstyle}
              onChange={(e) => setHairstyle(e.target.value)}
              placeholder={t('studio.hairstylePlaceholder')}
              className="form-input-glow"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block flex items-center gap-2">
              <UserCircle className="w-4 h-4" />
              {t('studio.body')}
            </label>
            <Input
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t('studio.bodyPlaceholder')}
              className="form-input-glow"
            />
          </div>
        </div>
      </Card>

      {/* Section 3: Quick Prompt */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Sparkles className="w-5 h-5" />
          {t('studio.quickPromptSection')}
        </h3>
        <div className="space-y-4">
          <div>
            <Textarea
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder={t('studio.quickPromptPlaceholder')}
              rows={3}
              className="form-input-glow"
            />
          </div>
          
          <Button 
            onClick={handleGenerateSuggestion} 
            disabled={!quickPrompt.trim() || isGeneratingPrompt}
            className="w-full btn-glow-yellow blinking-attention"
            variant="outline"
          >
            {isGeneratingPrompt ? (
              <>{t('studio.generating')}</>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                {t('studio.aiSuggest')}
              </>
            )}
          </Button>
        </div>
      </Card>

      {/* Section 4: Detailed Description */}
      <Card className="p-6 bg-gradient-to-br from-accent/5 to-primary/5">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Paintbrush className="w-5 h-5" />
          {t('studio.detailedDescription')}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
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
              <ShirtIcon className="w-4 h-4" />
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
            <label className="text-sm font-medium mb-2 block flex items-center gap-2">
              <Paintbrush className="w-4 h-4" />
              {t('studio.styleAesthetic')}
            </label>
            <Input
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              placeholder={t('studio.stylePlaceholder')}
              className="form-input-glow"
            />
          </div>
        </div>
        <p className="text-sm text-muted-foreground italic">
          * {t('studio.optionalNote')}
        </p>
      </Card>

      {/* Section 5: Generate Final Prompt */}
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

      {/* Action Buttons */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Button
          onClick={() => handleCreateImages(1)}
          disabled={!generatedPrompt || isCreatingImages}
          size="lg"
          className="w-full btn-glow-cyan btn-hover-lift"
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
        <Button
          onClick={() => handleCreateImages(3)}
          disabled={!generatedPrompt || isCreatingImages}
          size="lg"
          className="w-full btn-glow-red btn-hover-lift"
          variant="destructive"
        >
          {isCreatingImages ? (
            <>{t('studio.creating')}</>
          ) : (
            <>
              <Sparkles className="w-4 h-4 mr-2" />
              {t('studio.create3Images')}
            </>
          )}
        </Button>
      </div>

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
