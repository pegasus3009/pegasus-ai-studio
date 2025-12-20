import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { 
  Video, 
  Play, 
  Pause, 
  Upload, 
  Sparkles,
  Film,
  Settings,
  Wand2,
  RefreshCw
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCredits } from '@/hooks/useCredits';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { 
  ANIMATION_EFFECTS, 
  ASPECT_RATIOS, 
  VideoSettings,
  AnimationEffect
} from './types';
import { useVideoGenerator } from './useVideoGenerator';
import { EffectPreview } from './EffectPreview';
import { VideoSocialShare } from './VideoSocialShare';
import { cn } from '@/lib/utils';

interface VideoFromImageGeneratorProps {
  initialImageUrl?: string;
  className?: string;
}

export function VideoFromImageGenerator({ 
  initialImageUrl,
  className 
}: VideoFromImageGeneratorProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { credits, refetch: refetchCredits } = useCredits();
  
  const [imageUrl, setImageUrl] = useState<string>(initialImageUrl || '');
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTab, setActiveTab] = useState('effects');
  const [settings, setSettings] = useState<VideoSettings>({
    effect: ANIMATION_EFFECTS[0],
    duration: 5,
    quality: 'medium',
    aspectRatio: '9:16',
    showWatermark: true
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  
  const { 
    isGenerating, 
    progress, 
    videoBlob, 
    generateVideo, 
    downloadVideo, 
    reset 
  } = useVideoGenerator();

  useEffect(() => {
    if (initialImageUrl) {
      setImageUrl(initialImageUrl);
    }
  }, [initialImageUrl]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error(t('video.invalid_image', 'Vui lòng chọn file ảnh'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setImageUrl(e.target?.result as string);
      reset();
    };
    reader.readAsDataURL(file);
  };

  const handleEffectSelect = (effect: AnimationEffect) => {
    setSettings(prev => ({ ...prev, effect }));
    setIsPlaying(true);
    // Auto-stop preview after one loop
    setTimeout(() => setIsPlaying(false), effect.duration * 1000);
  };

  const handleGenerate = async () => {
    if (!imageUrl) {
      toast.error(t('video.no_image', 'Vui lòng tải lên một ảnh'));
      return;
    }

    if (!user) {
      toast.error(t('video.login_required', 'Vui lòng đăng nhập'));
      return;
    }

    if (credits.available_credits < 2) {
      toast.error(t('video.no_credits', 'Không đủ credits'));
      return;
    }

    try {
      // Deduct credits
      const { data: deducted, error } = await supabase.rpc('deduct_credit', {
        _user_id: user.id,
        _amount: 2,
        _reference_id: 'video_generation'
      });
      
      if (error || !deducted) {
        toast.error(t('video.no_credits', 'Không đủ credits'));
        return;
      }
      
      refetchCredits();

      await generateVideo(imageUrl, settings);
      toast.success(t('video.generated', 'Đã tạo video thành công!'));
    } catch (error) {
      console.error('Video generation error:', error);
      toast.error(t('video.generation_failed', 'Tạo video thất bại'));
    }
  };

  const handleDownload = () => {
    if (videoBlob) {
      const filename = `pegasus-ai-video-${Date.now()}.webm`;
      downloadVideo(videoBlob, filename);
      toast.success(t('video.downloaded', 'Đã tải video!'));
    }
  };

  return (
    <div className={cn("grid gap-6 lg:grid-cols-2", className)}>
      {/* Left: Preview */}
      <div className="space-y-4">
        <Card className="overflow-hidden border-2 border-dashed border-muted-foreground/25 hover:border-primary/50 transition-colors">
          <CardContent className="p-4">
            {imageUrl ? (
              <div className="relative">
                {videoBlob ? (
                  <div className="relative">
                    <video
                      ref={videoRef}
                      src={URL.createObjectURL(videoBlob)}
                      controls
                      loop
                      className={cn(
                        "w-full rounded-xl",
                        settings.aspectRatio === '9:16' && "aspect-[9/16] max-h-[500px] mx-auto",
                        settings.aspectRatio === '1:1' && "aspect-square max-h-[400px] mx-auto",
                        settings.aspectRatio === '4:5' && "aspect-[4/5] max-h-[450px] mx-auto"
                      )}
                    />
                    <div className="absolute top-2 right-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={reset}
                        className="gap-1"
                      >
                        <RefreshCw className="w-4 h-4" />
                        {t('video.new', 'Tạo mới')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <EffectPreview
                    imageUrl={imageUrl}
                    effect={settings.effect}
                    isPlaying={isPlaying}
                    aspectRatio={settings.aspectRatio}
                    className={cn(
                      "w-full mx-auto",
                      settings.aspectRatio === '9:16' && "max-h-[500px]",
                      settings.aspectRatio === '1:1' && "max-h-[400px]",
                      settings.aspectRatio === '4:5' && "max-h-[450px]"
                    )}
                  />
                )}
              </div>
            ) : (
              <div 
                className="aspect-[9/16] max-h-[500px] mx-auto flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-muted/50 rounded-xl transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center">
                  <Upload className="w-10 h-10 text-white" />
                </div>
                <div className="text-center">
                  <p className="font-medium">{t('video.upload_image', 'Tải ảnh lên')}</p>
                  <p className="text-sm text-muted-foreground">
                    {t('video.upload_hint', 'Nhấn để chọn ảnh AI của bạn')}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Playback controls */}
        {imageUrl && !videoBlob && (
          <div className="flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="lg"
              onClick={() => setIsPlaying(!isPlaying)}
              className="gap-2"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-5 h-5" />
                  {t('video.pause', 'Dừng')}
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  {t('video.preview', 'Xem trước')}
                </>
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="gap-2"
            >
              <Upload className="w-4 h-4" />
              {t('video.change_image', 'Đổi ảnh')}
            </Button>
          </div>
        )}

        {/* Generation progress */}
        {isGenerating && progress && (
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{progress.message}</span>
                <span className="text-sm text-muted-foreground">{Math.round(progress.progress)}%</span>
              </div>
              <Progress value={progress.progress} className="h-2" />
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Film className="w-4 h-4 animate-pulse" />
                <span>{t('video.generating', 'Đang tạo video...')}</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Video ready - Share options */}
        {videoBlob && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-yellow-500" />
                {t('video.ready', 'Video đã sẵn sàng!')}
              </CardTitle>
              <CardDescription>
                {t('video.ready_desc', 'Tải về hoặc chia sẻ video của bạn')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <VideoSocialShare 
                videoBlob={videoBlob} 
                onDownload={handleDownload}
              />
            </CardContent>
          </Card>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />
      </div>

      {/* Right: Settings */}
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Video className="w-5 h-5" />
              {t('video.title', 'Tạo Video từ Ảnh AI')}
            </CardTitle>
            <CardDescription>
              {t('video.description', 'Biến ảnh AI thành video động cho TikTok, Instagram Reels')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="effects" className="gap-2">
                  <Wand2 className="w-4 h-4" />
                  {t('video.effects', 'Hiệu ứng')}
                </TabsTrigger>
                <TabsTrigger value="settings" className="gap-2">
                  <Settings className="w-4 h-4" />
                  {t('video.settings', 'Cài đặt')}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="effects" className="mt-4">
                <ScrollArea className="h-[320px] pr-4">
                  <div className="grid grid-cols-2 gap-2">
                    {ANIMATION_EFFECTS.map((effect) => (
                      <button
                        key={effect.id}
                        onClick={() => handleEffectSelect(effect)}
                        className={cn(
                          "flex flex-col items-start gap-1 p-3 rounded-lg border text-left transition-all hover:scale-[1.02]",
                          settings.effect.id === effect.id
                            ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                            : "border-border hover:border-primary/50 hover:bg-muted/50"
                        )}
                      >
                        <div className="flex items-center gap-2 w-full">
                          <span className="text-xl">{effect.icon}</span>
                          <span className="font-medium text-sm truncate flex-1">
                            {effect.nameVi}
                          </span>
                        </div>
                        <span className="text-xs text-muted-foreground line-clamp-1">
                          {effect.preview}
                        </span>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              </TabsContent>

              <TabsContent value="settings" className="mt-4 space-y-6">
                {/* Aspect Ratio */}
                <div className="space-y-3">
                  <Label>{t('video.aspect_ratio', 'Tỷ lệ khung hình')}</Label>
                  <RadioGroup
                    value={settings.aspectRatio}
                    onValueChange={(value) => 
                      setSettings(prev => ({ 
                        ...prev, 
                        aspectRatio: value as '9:16' | '1:1' | '4:5' 
                      }))
                    }
                    className="flex gap-3"
                  >
                    {ASPECT_RATIOS.map((ratio) => (
                      <label
                        key={ratio.id}
                        className={cn(
                          "flex-1 flex flex-col items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all",
                          settings.aspectRatio === ratio.id
                            ? "border-primary bg-primary/10"
                            : "border-border hover:border-primary/50"
                        )}
                      >
                        <RadioGroupItem value={ratio.id} className="sr-only" />
                        <div 
                          className={cn(
                            "bg-muted rounded border-2 border-muted-foreground/30",
                            ratio.id === '9:16' && "w-6 h-10",
                            ratio.id === '1:1' && "w-8 h-8",
                            ratio.id === '4:5' && "w-7 h-9"
                          )}
                        />
                        <span className="text-xs font-medium">{ratio.name}</span>
                      </label>
                    ))}
                  </RadioGroup>
                </div>

                {/* Duration */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>{t('video.duration', 'Thời lượng')}</Label>
                    <span className="text-sm font-medium">{settings.duration}s</span>
                  </div>
                  <Slider
                    value={[settings.duration]}
                    onValueChange={([value]) => 
                      setSettings(prev => ({ ...prev, duration: value }))
                    }
                    min={3}
                    max={15}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>3s</span>
                    <span>15s</span>
                  </div>
                </div>

                {/* Quality */}
                <div className="space-y-3">
                  <Label>{t('video.quality', 'Chất lượng')}</Label>
                  <RadioGroup
                    value={settings.quality}
                    onValueChange={(value) => 
                      setSettings(prev => ({ 
                        ...prev, 
                        quality: value as 'low' | 'medium' | 'high' 
                      }))
                    }
                    className="flex gap-3"
                  >
                    {(['low', 'medium', 'high'] as const).map((q) => (
                      <label
                        key={q}
                        className={cn(
                          "flex-1 flex flex-col items-center gap-1 p-3 rounded-lg border cursor-pointer transition-all",
                          settings.quality === q
                            ? "border-primary bg-primary/10"
                            : "border-border hover:border-primary/50"
                        )}
                      >
                        <RadioGroupItem value={q} className="sr-only" />
                        <span className="text-sm font-medium capitalize">
                          {q === 'low' ? '720p' : q === 'medium' ? '1080p' : '4K'}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {q === 'low' ? 'Nhanh' : q === 'medium' ? 'Cân bằng' : 'Chậm'}
                        </span>
                      </label>
                    ))}
                  </RadioGroup>
                </div>

                {/* Watermark */}
                <div className="flex items-center justify-between">
                  <div>
                    <Label>{t('video.watermark', 'Watermark')}</Label>
                    <p className="text-xs text-muted-foreground">
                      {t('video.watermark_desc', 'Hiển thị logo Pegasus AI')}
                    </p>
                  </div>
                  <Switch
                    checked={settings.showWatermark}
                    onCheckedChange={(checked) => 
                      setSettings(prev => ({ ...prev, showWatermark: checked }))
                    }
                  />
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Generate button */}
        {!videoBlob && (
          <Button
            onClick={handleGenerate}
            disabled={!imageUrl || isGenerating}
            size="lg"
            className="w-full gap-2 h-14 text-lg bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 hover:from-pink-600 hover:via-purple-600 hover:to-indigo-600"
          >
            {isGenerating ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                {t('video.generating', 'Đang tạo video...')}
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                {t('video.generate', 'Tạo Video')}
                <span className="ml-2 text-sm opacity-75">(2 credits)</span>
              </>
            )}
          </Button>
        )}

        {/* Info card */}
        <Card className="bg-gradient-to-br from-pink-500/10 to-purple-500/10 border-pink-500/20">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-gradient-to-br from-pink-500 to-purple-600">
                <Video className="w-4 h-4 text-white" />
              </div>
              <div className="space-y-1">
                <p className="font-medium text-sm">
                  {t('video.info_title', 'Video cho mạng xã hội')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('video.info_desc', 'Tạo video ngắn từ ảnh AI với hiệu ứng chuyên nghiệp, tối ưu cho TikTok, Instagram Reels, Facebook Reels và Zalo.')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
