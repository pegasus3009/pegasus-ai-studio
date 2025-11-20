import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Upload, Wand2, Download, ImageIcon, Sparkles, Share2, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Progress } from "@/components/ui/progress";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { ImageCropDialog } from "@/components/ImageCropDialog";
import { ImageAdjustmentPanel, AdjustmentParams } from "@/components/ImageAdjustmentPanel";
import { ResultImageViewer } from "@/components/ResultImageViewer";
import { compressImage } from "@/lib/imageUtils";
import { ProcessingProgress } from "@/components/ProcessingProgress";
import { useLanguage } from "@/contexts/LanguageContext";

export default function Restoration() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [originalImage, setOriginalImage] = useState<string | null>(() => {
    return sessionStorage.getItem('restoration_original') || null;
  });
  const [restoredImage, setRestoredImage] = useState<string | null>(() => {
    return sessionStorage.getItem('restoration_restored') || null;
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [restoreOptions, setRestoreOptions] = useState(() => {
    const saved = sessionStorage.getItem('restoration_options');
    return saved ? JSON.parse(saved) : {
      colorize: true,
      smooth: true,
      contrast: true,
      sharpen: true,
      fixDefects: true,
      fixBackground: true,
      enhanceContext: true
    };
  });
  const [promptNotes, setPromptNotes] = useState<string>(() => {
    return sessionStorage.getItem('restoration_prompt_notes') || '';
  });
  const [showCropDialog, setShowCropDialog] = useState(false);
  const [tempUploadedImage, setTempUploadedImage] = useState<string | null>(null);
  const [adjustedVersions, setAdjustedVersions] = useState<Array<{ id: string; imageUrl: string; params: AdjustmentParams }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persist state to sessionStorage
  useEffect(() => {
    if (originalImage) {
      sessionStorage.setItem('restoration_original', originalImage);
    } else {
      sessionStorage.removeItem('restoration_original');
    }
  }, [originalImage]);

  useEffect(() => {
    if (restoredImage) {
      sessionStorage.setItem('restoration_restored', restoredImage);
    } else {
      sessionStorage.removeItem('restoration_restored');
    }
  }, [restoredImage]);

  useEffect(() => {
    sessionStorage.setItem('restoration_options', JSON.stringify(restoreOptions));
  }, [restoreOptions]);

  useEffect(() => {
    sessionStorage.setItem('restoration_prompt_notes', promptNotes);
  }, [promptNotes]);

  useEffect(() => {
    if (!user) {
      toast.error(t('restoration.error.sign_in'));
      navigate("/auth");
    }
  }, [user, navigate, t]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        toast.error(t('restoration.error.invalid_format'));
        return;
      }

      // Validate file size (10MB max)
      const maxSize = 10 * 1024 * 1024; // 10MB in bytes
      if (file.size > maxSize) {
        toast.error(t('restoration.error.file_too_large'));
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const imageUrl = event.target?.result as string;
        setTempUploadedImage(imageUrl);
        setShowCropDialog(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCropConfirm = (croppedImageUrl: string) => {
    setOriginalImage(croppedImageUrl);
    setRestoredImage(null);
    setAdjustedVersions([]);
    setShowCropDialog(false);
    setTempUploadedImage(null);
    toast.success(t('restoration.success.upload'));
  };

  const applyAdjustments = (imageUrl: string, params: AdjustmentParams): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
          // Brightness
          data[i] = Math.max(0, Math.min(255, data[i] + params.brightness));
          data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + params.brightness));
          data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + params.brightness));

          // Contrast
          const contrastFactor = (259 * (params.contrast + 255)) / (255 * (259 - params.contrast));
          data[i] = contrastFactor * (data[i] - 128) + 128;
          data[i + 1] = contrastFactor * (data[i + 1] - 128) + 128;
          data[i + 2] = contrastFactor * (data[i + 2] - 128) + 128;

          // Saturation
          const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          const satFactor = params.saturation / 100;
          data[i] = gray + (data[i] - gray) * (1 + satFactor);
          data[i + 1] = gray + (data[i + 1] - gray) * (1 + satFactor);
          data[i + 2] = gray + (data[i + 2] - gray) * (1 + satFactor);
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL("image/jpeg", 0.95));
      };
      img.src = imageUrl;
    });
  };

  const handleAdjustment = async (params: AdjustmentParams) => {
    if (!restoredImage) return;

    const adjustedImage = await applyAdjustments(restoredImage, params);
    const newVersion = {
      id: Date.now().toString(),
      imageUrl: adjustedImage,
      params,
    };

    setAdjustedVersions((prev) => [...prev, newVersion]);
    toast.success(t('restoration.success.adjustment'));
  };

  const handleDownloadVersion = (imageUrl: string, versionId: string) => {
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = `restored-v${versionId}-${Date.now()}.png`;
    link.click();
    toast.success(t('restoration.success.download'));
  };

  const handleShare = async (imageUrl: string) => {
    try {
      const blob = await fetch(imageUrl).then((r) => r.blob());
      const file = new File([blob], "restored-image.png", { type: "image/png" });

      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: t('restoration.share.title'),
          text: t('restoration.share.text'),
        });
        toast.success(t('restoration.success.shared'));
      } else {
        // Fallback: copy link
        await navigator.clipboard.writeText(window.location.href);
        toast.success(t('restoration.success.link_copied'));
      }
    } catch (error) {
      toast.error(t('restoration.error.share_failed'));
    }
  };

  const handleRestore = async () => {
    if (!originalImage) return;
    
    setIsProcessing(true);
    setProgress(0);
    toast.info(t('restoration.info.processing'));
    
    try {
      // Compress image before sending to AI
      setProgress(10);
      const compressedImage = await compressImage(originalImage, 2, 2048);
      setProgress(20);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(t('restoration.error.sign_in'));
        navigate("/auth");
        return;
      }

      setProgress(30);
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { 
          imageUrl: compressedImage,
          operation: 'restore',
          options: restoreOptions,
          promptNotes: promptNotes.trim() || undefined
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      setProgress(60);

      if (error) {
        console.error('Restoration error:', error);
        throw error;
      }

      setProgress(90);

      if (data?.processedImageUrl) {
        setProgress(100);
        setRestoredImage(data.processedImageUrl);
        
        // Show success message with remaining quota for free users
        if (data.remainingQuota !== null && data.remainingQuota !== undefined) {
          toast.success(t('restoration.success.restored_quota').replace('{quota}', data.remainingQuota));
        } else if (data.isPremium) {
          toast.success(t('restoration.success.restored_premium'));
        } else {
          toast.success(t('restoration.success.restored'));
        }
      } else {
        throw new Error("No processed image returned");
      }
    } catch (error: any) {
      console.error('Restoration error:', error);
      const errorMsg = error?.message || String(error);
      if (errorMsg.includes('giới hạn') && errorMsg.includes('ảnh/ngày')) {
        toast.error(errorMsg);
      } else if (errorMsg.includes('Rate limit')) {
        toast.error(t('restoration.error.rate_limit'));
      } else if (errorMsg.includes('credits')) {
        toast.error(t('restoration.error.credits'));
      } else {
        toast.error(errorMsg || t('restoration.error.failed'));
      }
    } finally {
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        <Header />
        <PageBreadcrumb />
        
        <main className="pt-24 pb-12 px-4">
          <div className="container mx-auto max-w-7xl">
            {/* Page Header */}
            <div className="mb-8 text-center animate-slide-up">
              <h1 className="text-4xl font-bold mb-2">{t('restoration.title')}</h1>
              <p className="text-muted-foreground text-lg">
                {t('restoration.description')}
              </p>
            </div>

          {/* Upload Section */}
          <input
            ref={fileInputRef}
            id="restoration-file-input"
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="sr-only"
          />
          {!originalImage ? (
            <Card className="p-12 text-center bg-gradient-card border-2 border-dashed border-primary/30 animate-slide-up">
              <Upload className="w-16 h-16 mx-auto mb-6 text-primary" />
              <h2 className="text-2xl font-bold mb-3">{t('restoration.upload.title')}</h2>
              <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                {t('restoration.upload.description')}
              </p>
              
              <label htmlFor="restoration-file-input" className="inline-block">
                <Button size="lg" className="bg-gradient-primary pointer-events-none" asChild>
                  <span className="cursor-pointer pointer-events-auto">
                    <Upload className="w-5 h-5 mr-2" />
                    {t('restoration.upload.button')}
                  </span>
                </Button>
              </label>
            </Card>
          ) : (
            <div className="space-y-6 animate-fade-in">
              {/* Restore Options */}
              <Card className="p-6">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Wand2 className="w-5 h-5 text-primary" />
                  {t('restoration.options.title')}
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="colorize" 
                      checked={restoreOptions.colorize}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, colorize: checked as boolean }))
                      }
                    />
                    <Label htmlFor="colorize" className="cursor-pointer">
                      {t('restoration.options.colorize')}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="smooth" 
                      checked={restoreOptions.smooth}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, smooth: checked as boolean }))
                      }
                    />
                    <Label htmlFor="smooth" className="cursor-pointer">
                      {t('restoration.options.smooth')}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="contrast" 
                      checked={restoreOptions.contrast}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, contrast: checked as boolean }))
                      }
                    />
                    <Label htmlFor="contrast" className="cursor-pointer">
                      {t('restoration.options.contrast')}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="sharpen" 
                      checked={restoreOptions.sharpen}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, sharpen: checked as boolean }))
                      }
                    />
                    <Label htmlFor="sharpen" className="cursor-pointer">
                      {t('restoration.options.sharpen')}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2 sm:col-span-2">
                    <Checkbox 
                      id="fixDefects" 
                      checked={restoreOptions.fixDefects}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, fixDefects: checked as boolean }))
                      }
                    />
                    <Label htmlFor="fixDefects" className="cursor-pointer">
                      {t('restoration.options.fix_defects')}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="fixBackground" 
                      checked={restoreOptions.fixBackground}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, fixBackground: checked as boolean }))
                      }
                    />
                    <Label htmlFor="fixBackground" className="cursor-pointer">
                      {t('restoration.options.fix_background')}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="enhanceContext" 
                      checked={restoreOptions.enhanceContext}
                      onCheckedChange={(checked) => 
                        setRestoreOptions(prev => ({ ...prev, enhanceContext: checked as boolean }))
                      }
                    />
                    <Label htmlFor="enhanceContext" className="cursor-pointer">
                      {t('restoration.options.enhance_context')}
                    </Label>
                  </div>
                </div>

                {/* Prompt Notes */}
                <div className="mt-4 space-y-2">
                  <Label htmlFor="promptNotes" className="text-sm font-medium">
                    {t('restoration.prompt_notes.label')}
                  </Label>
                  <Textarea
                    id="promptNotes"
                    placeholder={t('restoration.prompt_notes.placeholder')}
                    value={promptNotes}
                    onChange={(e) => setPromptNotes(e.target.value)}
                    className="min-h-[80px] resize-none"
                    maxLength={500}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('restoration.prompt_notes.hint')}
                  </p>
                </div>
              </Card>

              {/* Image Display */}
              {isProcessing ? (
                <Card className="p-4">
                  <div className="aspect-square bg-gradient-card rounded-lg flex items-center justify-center border border-border overflow-hidden relative">
                    <div className="w-full h-full animate-fade-in">
                      <Skeleton className="w-full h-full rounded-lg" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center px-8 w-full max-w-xs">
                          <Sparkles className="w-12 h-12 mx-auto mb-4 text-primary animate-pulse" />
                          <p className="text-sm font-medium text-foreground mb-2">{t('restoration.processing.title')}</p>
                          <Progress value={progress} className="mb-2" />
                          <p className="text-xs text-muted-foreground">{Math.round(progress)}% {t('restoration.processing.complete')}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ) : restoredImage ? (
                <Card className="p-4">
                  <div className="relative">
                    <ResultImageViewer
                      originalImage={originalImage}
                      resultImage={restoredImage}
                      beforeLabel={t('restoration.comparison.original')}
                      afterLabel={t('restoration.comparison.restored')}
                      onDownload={() => {
                        const link = document.createElement('a');
                        link.href = restoredImage;
                        link.download = `restored-${Date.now()}.png`;
                        link.click();
                        toast.success(t('restoration.toast.downloading'));
                      }}
                    />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-8 w-8 rounded-full opacity-80 hover:opacity-100 z-10"
                      onClick={() => {
                        setOriginalImage(null);
                        setRestoredImage(null);
                        setAdjustedVersions([]);
                        sessionStorage.removeItem('restoration_original');
                        sessionStorage.removeItem('restoration_restored');
                      }}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </Card>
              ) : (
                <Card className="p-4">
                  <div className="aspect-square bg-muted rounded-lg overflow-hidden relative">
                    <img
                      src={originalImage}
                      alt="Original"
                      className="w-full h-full object-cover"
                    />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-8 w-8 rounded-full opacity-80 hover:opacity-100"
                      onClick={() => {
                        setOriginalImage(null);
                        setRestoredImage(null);
                        setAdjustedVersions([]);
                        sessionStorage.removeItem('restoration_original');
                        sessionStorage.removeItem('restoration_restored');
                      }}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </Card>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-4">
              <label htmlFor="restoration-file-input" className="cursor-pointer">
                <Button variant="outline" className="pointer-events-none" asChild>
                  <span className="cursor-pointer pointer-events-auto">
                    <Upload className="w-4 h-4 mr-2" />
                    {t('restoration.button.upload_different')}
                  </span>
                </Button>
              </label>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="lg"
                    className="bg-cta hover:bg-cta/90"
                    onClick={handleRestore}
                    disabled={isProcessing}
                  >
                    <Wand2 className="w-4 h-4 mr-2" />
                    {isProcessing ? t('restoration.button.restoring') : t('restoration.button.restore')}
                  </Button>
                </TooltipTrigger>
                {isProcessing && (
                  <TooltipContent>
                    <p>{t('restoration.tooltip.processing')}</p>
                  </TooltipContent>
                )}
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant="outline"
                    disabled={!restoredImage}
                    onClick={() => handleShare(restoredImage!)}
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    {t('restoration.button.share')}
                  </Button>
                </TooltipTrigger>
                {!restoredImage && (
                  <TooltipContent>
                    <p>{t('restoration.tooltip.restore_first')}</p>
                  </TooltipContent>
                )}
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant="outline"
                    disabled={!restoredImage}
                    onClick={() => handleShare(restoredImage!)}
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    {t('restoration.button.share')}
                  </Button>
                </TooltipTrigger>
                {!restoredImage && (
                  <TooltipContent>
                    <p>{t('restoration.tooltip.restore_first')}</p>
                  </TooltipContent>
                )}
              </Tooltip>
              </div>

              {/* Post-restoration adjustments */}
              {restoredImage && (
                <div className="space-y-6 mt-8 animate-fade-in">
                  <ImageAdjustmentPanel
                    originalImage={restoredImage}
                    onAdjust={handleAdjustment}
                  />

                  {/* Adjusted versions gallery */}
                  {adjustedVersions.length > 0 && (
                    <Card className="p-6">
                      <h3 className="font-semibold text-lg mb-4">
                        {t('restoration.versions.adjusted_title')} ({adjustedVersions.length})
                      </h3>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {adjustedVersions.map((version) => (
                          <div key={version.id} className="relative group">
                            <div className="aspect-square rounded-lg overflow-hidden border border-border">
                              <img
                                src={version.imageUrl}
                                alt={`Version ${version.id}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleDownloadVersion(version.imageUrl, version.id)}
                              >
                                <Download className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleShare(version.imageUrl)}
                              >
                                <Share2 className="w-4 h-4" />
                              </Button>
                            </div>
                            <p className="text-xs text-muted-foreground mt-2 text-center">
                              S:{version.params.brightness} C:{version.params.contrast} H:{version.params.saturation}
                            </p>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Crop Dialog */}
          {tempUploadedImage && (
            <ImageCropDialog
              open={showCropDialog}
              imageUrl={tempUploadedImage}
              onClose={() => {
                setShowCropDialog(false);
                setTempUploadedImage(null);
              }}
              onConfirm={handleCropConfirm}
            />
          )}

          {/* Features */}
          <div className="grid sm:grid-cols-3 gap-6 mt-12">
            <Card className="p-6 text-center">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Wand2 className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">{t('restoration.features.auto_enhancement.title')}</h3>
              <p className="text-sm text-muted-foreground">
                {t('restoration.features.auto_enhancement.description')}
              </p>
            </Card>

            <Card className="p-6 text-center">
              <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mx-auto mb-4">
                <ImageIcon className="w-6 h-6 text-accent" />
              </div>
              <h3 className="font-semibold mb-2">{t('restoration.features.color_restoration.title')}</h3>
              <p className="text-sm text-muted-foreground">
                {t('restoration.features.color_restoration.description')}
              </p>
            </Card>

            <Card className="p-6 text-center">
              <div className="w-12 h-12 rounded-lg bg-cta/10 flex items-center justify-center mx-auto mb-4">
                <Download className="w-6 h-6 text-cta" />
              </div>
              <h3 className="font-semibold mb-2">{t('restoration.features.high_resolution.title')}</h3>
              <p className="text-sm text-muted-foreground">
                {t('restoration.features.high_resolution.description')}
              </p>
            </Card>
          </div>
          </div>
        </main>
      </div>
    </TooltipProvider>
  );
}
