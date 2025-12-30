import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Upload, Wand2, Download, X, Heart, Users, Maximize2, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImageComparisonSlider } from "@/components/ImageComparisonSlider";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { isCreditRelatedError, showCreditErrorWithReportOption } from "@/lib/creditErrorHandler";

interface CouplePhotoEditorProps {
  t: (key: string) => string;
  language: string;
  credits: any;
}

const COUPLE_STYLE_PRESETS = [
  {
    id: "modern-wedding",
    translationKey: "couple_editor.style_modern_wedding",
    prompt: "Professional modern wedding photography, elegant couple portrait, natural lighting, romantic atmosphere, high-end fashion style, cinematic composition"
  },
  {
    id: "traditional-wedding",
    translationKey: "couple_editor.style_traditional_wedding",
    prompt: "Traditional Vietnamese wedding photo, áo dài, cultural heritage, classic pose, red and gold colors, ceremonial atmosphere"
  },
  {
    id: "school-uniform",
    translationKey: "couple_editor.style_school_uniform",
    prompt: "High school couple in uniform, youthful and innocent, Vietnamese school uniform, campus background, natural teenage romance"
  },
  {
    id: "matching-outfits",
    translationKey: "couple_editor.style_matching_outfits",
    prompt: "Couple wearing matching outfits, coordinated colors and style, casual and trendy, playful and fun atmosphere, street fashion"
  },
  {
    id: "beach-sunset",
    translationKey: "couple_editor.style_beach_sunset",
    prompt: "Romantic couple at beach during sunset, golden hour lighting, ocean waves, intimate moment, dreamy atmosphere"
  },
  {
    id: "cafe-date",
    translationKey: "couple_editor.style_cafe_date",
    prompt: "Couple at cozy cafe, warm lighting, intimate conversation, coffee cups, modern interior, relaxed and natural"
  }
];

export const CouplePhotoEditor = ({ t, language, credits }: CouplePhotoEditorProps) => {
  const [image1, setImage1] = useState<string | null>(null);
  const [image2, setImage2] = useState<string | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<string>("");
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [result, setResult] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'result' | 'slider'>('result');

  const image1InputRef = useRef<HTMLInputElement>(null);
  const image2InputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setImage: (img: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      toast.error(t('couple_editor.error_format'));
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error(t('couple_editor.error_size'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setImage(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!image1) {
      toast.error(t('couple_editor.error_no_image'));
      return;
    }

    if (!selectedStyle) {
      toast.error(t('couple_editor.error_no_style'));
      return;
    }

    setIsProcessing(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(t('couple_editor.error_login'));
        return;
      }

      const stylePreset = COUPLE_STYLE_PRESETS.find(s => s.id === selectedStyle);
      const fullPrompt = `${stylePreset?.prompt || ''}. ${customPrompt}`.trim();

      const { data, error } = await supabase.functions.invoke("generate-couple-photo", {
        body: {
          image1,
          image2: image2 || null,
          stylePrompt: fullPrompt,
          language
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      if (data?.resultImage) {
        setResult(data.resultImage);
        toast.success(t('couple_editor.success_generate'));
      } else {
        throw new Error(t('couple_editor.error_no_result'));
      }
    } catch (error: any) {
      console.error("Couple photo generation error:", error);
      if (isCreditRelatedError(error)) {
        showCreditErrorWithReportOption(error, language, "Couple Photo Editor");
      } else {
        toast.error(error.message || t('couple_editor.error_generate'));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = async (imageUrl: string) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `couple-photo-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(t('couple_editor.success_download'));
    } catch (error) {
      toast.error(t('couple_editor.error_download'));
    }
  };

  const handleReset = () => {
    setImage1(null);
    setImage2(null);
    setResult(null);
    setSelectedStyle("");
    setCustomPrompt("");
    setViewMode('result');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold">{t('couple_editor.title')}</h2>
        </div>
        {credits && (
          <div className="text-sm text-muted-foreground">
            {t('couple_editor.credits')}: {credits.remaining}/{credits.total}
          </div>
        )}
      </div>

      {/* Guide */}
      <Card className="p-4 bg-primary/5 border-primary/20">
        <div className="flex items-start gap-2">
          <Heart className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
          <div className="space-y-1">
            <p className="text-sm font-medium">{t('couple_editor.guide_title')}</p>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li>{t('couple_editor.guide_step1')}</li>
              <li>{t('couple_editor.guide_step2')}</li>
              <li>{t('couple_editor.guide_step3')}</li>
              <li>{t('couple_editor.guide_step4')}</li>
            </ol>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Panel: Upload & Settings */}
        <div className="space-y-6">
          {/* Image Upload */}
          <Card className="p-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Upload className="h-5 w-5" />
              {t('couple_editor.upload_section')}
            </h3>

            <div className="space-y-4">
              {/* Image 1 */}
              <div>
                <Label className="mb-2">{t('couple_editor.image1_label')}</Label>
                <input
                  ref={image1InputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e, setImage1)}
                />
                {!image1 ? (
                  <Button
                    onClick={() => image1InputRef.current?.click()}
                    variant="outline"
                    className="w-full h-32 border-dashed"
                  >
                    <div className="text-center">
                      <Upload className="h-8 w-8 mx-auto mb-2" />
                      <span>{t('couple_editor.choose_first')}</span>
                    </div>
                  </Button>
                ) : (
                  <div className="relative">
                    <img
                      src={image1}
                      alt="Image 1"
                      className="w-full h-48 object-cover rounded-lg"
                    />
                    <Button
                      size="icon"
                      variant="destructive"
                      className="absolute top-2 right-2"
                      onClick={() => setImage1(null)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Image 2 */}
              <div>
                <Label className="mb-2">{t('couple_editor.image2_label')}</Label>
                <input
                  ref={image2InputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e, setImage2)}
                />
                {!image2 ? (
                  <Button
                    onClick={() => image2InputRef.current?.click()}
                    variant="outline"
                    className="w-full h-32 border-dashed"
                  >
                    <div className="text-center">
                      <Upload className="h-8 w-8 mx-auto mb-2" />
                      <span>{t('couple_editor.choose_second')}</span>
                    </div>
                  </Button>
                ) : (
                  <div className="relative">
                    <img
                      src={image2}
                      alt="Image 2"
                      className="w-full h-48 object-cover rounded-lg"
                    />
                    <Button
                      size="icon"
                      variant="destructive"
                      className="absolute top-2 right-2"
                      onClick={() => setImage2(null)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Style Selection */}
          <Card className="p-6">
            <h3 className="font-semibold mb-4">{t('couple_editor.style_section')}</h3>
            <Select value={selectedStyle} onValueChange={setSelectedStyle}>
              <SelectTrigger>
                <SelectValue placeholder={t('couple_editor.select_style')} />
              </SelectTrigger>
              <SelectContent>
                {COUPLE_STYLE_PRESETS.map((style) => (
                  <SelectItem key={style.id} value={style.id}>
                    {t(style.translationKey)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Card>

          {/* Custom Prompt */}
          <Card className="p-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5" />
              {t('couple_editor.custom_section')}
            </h3>
            <Textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder={t('couple_editor.custom_prompt_placeholder')}
              rows={4}
            />
          </Card>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              onClick={handleGenerate}
              disabled={!image1 || !selectedStyle || isProcessing}
              className="flex-1"
              size="lg"
            >
              <Wand2 className="h-5 w-5 mr-2" />
              {isProcessing ? t('couple_editor.processing') : t('couple_editor.generate')}
            </Button>
            {result && (
              <Button onClick={handleReset} variant="outline" size="lg">
                <X className="h-5 w-5 mr-2" />
                {t('couple_editor.create_new')}
              </Button>
            )}
          </div>
        </div>

        {/* Right Panel: Result */}
        <div className="space-y-4">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">{t('couple_editor.result')}</h3>
              {result && (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setViewMode(viewMode === 'result' ? 'slider' : 'result')}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setFullscreenImage(result)}
                  >
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                  <Button size="sm" onClick={() => handleDownload(result)}>
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>

            {!result ? (
              <div className="aspect-square bg-muted rounded-lg flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <Heart className="h-16 w-16 mx-auto mb-4 opacity-20" />
                  <p>{t('couple_editor.result_placeholder')}</p>
                </div>
              </div>
            ) : viewMode === 'slider' && image1 ? (
              <ImageComparisonSlider
                beforeImage={image1}
                afterImage={result}
                beforeLabel={t('couple_editor.original_label')}
                afterLabel={t('couple_editor.result_label')}
              />
            ) : (
              <img
                src={result}
                alt="Couple photo result"
                className="w-full rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => setFullscreenImage(result)}
              />
            )}
          </Card>
        </div>
      </div>

      {/* Fullscreen Dialog */}
      <Dialog open={!!fullscreenImage} onOpenChange={() => setFullscreenImage(null)}>
        <DialogContent className="max-w-screen-lg">
          {fullscreenImage && (
            <img
              src={fullscreenImage}
              alt="Fullscreen view"
              className="w-full h-auto"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
