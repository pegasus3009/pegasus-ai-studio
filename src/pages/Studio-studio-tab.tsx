// Studio Tab Component - Import this into main Studio.tsx
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, X, Sparkles, FileText, Image, Layers, Download, Loader2 } from "lucide-react";
import { useState, useRef } from "react";

export const StudioTab = ({ t, language, compressImage, supabase, toast, credits }: any) => {
  const [studioFaceImage, setStudioFaceImage] = useState<string | null>(null);
  const [studioGender, setStudioGender] = useState('Nam');
  const [studioFraming, setStudioFraming] = useState('Chân dung');
  const [studioBackground, setStudioBackground] = useState('character');
  const [studioHairstyle, setStudioHairstyle] = useState('default');
  const [studioBody, setStudioBody] = useState('default');
  const [studioQuickPrompt, setStudioQuickPrompt] = useState('');
  const [studioTheme, setStudioTheme] = useState('');
  const [studioContext, setStudioContext] = useState('');
  const [studioLocation, setStudioLocation] = useState('');
  const [studioAction, setStudioAction] = useState('');
  const [studioOutfit, setStudioOutfit] = useState('');
  const [studioEmotion, setStudioEmotion] = useState('');
  const [studioStyle, setStudioStyle] = useState('');
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [studioResults, setStudioResults] = useState<string[]>([]);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [isCreatingImages, setIsCreatingImages] = useState(false);
  const studioFaceInputRef = useRef<HTMLInputElement>(null);

  const handleStudioFaceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedFile = await compressImage(file);
      const reader = new FileReader();
      reader.onloadend = () => setStudioFaceImage(reader.result as string);
      reader.readAsDataURL(compressedFile);
    } catch (error) {
      toast.error('Không thể tải ảnh lên');
    }
  };

  const handleGeneratePrompt = async () => {
    if (!studioFaceImage || !studioGender || !studioFraming) {
      toast.error(t('studio.error.no_basic', 'Vui lòng hoàn tất thiết lập'));
      return;
    }
    setIsGeneratingPrompt(true);
    try {
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: {
          operation: 'generate-studio-prompt',
          imageUrl: studioFaceImage,
          metadata: { gender: studioGender, framing: studioFraming, backgroundFocus: studioBackground, quickPrompt: studioQuickPrompt, theme: studioTheme, context: studioContext },
          language
        }
      });
      if (error) throw error;
      setGeneratedPrompt(data.prompt);
      toast.success(t('studio.success.prompt', '✅ Prompt đã được tạo!'));
      await credits.refetch();
    } catch (error: any) {
      toast.error(error.message?.includes('402') ? t('studio.error.no_credits', 'Hết credits') : t('studio.error.generate_failed', 'Lỗi'));
    } finally {
      setIsGeneratingPrompt(false);
    }
  };

  const handleCreateImages = async (count: 1 | 3) => {
    if (!studioFaceImage) {
      toast.error(t('studio.error.no_face', 'Vui lòng upload ảnh'));
      return;
    }
    setIsCreatingImages(true);
    try {
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: { operation: 'create-studio-images', imageUrl: studioFaceImage, prompt: generatedPrompt || `${studioGender}, ${studioFraming}`, count, language }
      });
      if (error) throw error;
      setStudioResults(data.images);
      toast.success(`✅ Đã tạo ${count} ảnh!`);
      await credits.refetch();
    } catch (error: any) {
      toast.error(error.message?.includes('402') ? t('studio.error.no_credits', 'Hết credits') : t('studio.error.create_failed', 'Lỗi'));
    } finally {
      setIsCreatingImages(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quick Guide */}
      <Card className="p-4 bg-muted/50">
        <h4 className="font-semibold text-sm mb-2">{t('studio.guide.title', 'Hướng dẫn nhanh')}</h4>
        <ol className="list-decimal list-inside space-y-1 text-xs text-muted-foreground">
          <li>{t('studio.guide.step1', 'Tải ảnh khuôn mặt...')}</li>
          <li>{t('studio.guide.step2', 'Tùy chỉnh...')}</li>
          <li>{t('studio.guide.step3', 'Tạo Prompt...')}</li>
          <li>{t('studio.guide.step4', 'Tạo ảnh...')}</li>
        </ol>
      </Card>

      {/* Upload Section */}
      <Card className="p-6 space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground border-b pb-2">{t('studio.upload.title', '1. Tải ảnh')}</h3>
        <div onClick={() => studioFaceInputRef.current?.click()} className="group relative flex justify-center items-center px-6 py-8 border-2 border-dashed rounded-xl cursor-pointer hover:border-primary transition-all min-h-[160px] bg-muted/30">
          <input ref={studioFaceInputRef} type="file" className="hidden" accept="image/*" onChange={handleStudioFaceUpload} />
          {studioFaceImage ? (
            <div className="relative w-full h-full flex items-center justify-center">
              <img src={studioFaceImage} alt="Face" className="max-h-48 rounded-lg object-contain" />
              <Button variant="destructive" size="icon" className="absolute top-2 right-2" onClick={(e) => { e.stopPropagation(); setStudioFaceImage(null); }}><X className="w-4 h-4" /></Button>
            </div>
          ) : (
            <div className="text-center">
              <Upload className="mx-auto h-12 w-12 text-muted-foreground group-hover:text-primary" />
              <p className="mt-2 text-sm font-semibold">{t('studio.upload.click', 'Nhấn để tải')}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Basic Setup */}
      <Card className="p-6 space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground border-b pb-2">{t('studio.setup.title', '2. Thiết lập')}</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><Label>{t('studio.setup.gender', 'Giới tính')}</Label><Select value={studioGender} onValueChange={setStudioGender}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Nam">Nam</SelectItem><SelectItem value="Nữ">Nữ</SelectItem></SelectContent></Select></div>
          <div><Label>{t('studio.setup.framing', 'Khung hình')}</Label><Select value={studioFraming} onValueChange={setStudioFraming}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Chân dung">Chân dung</SelectItem><SelectItem value="Bán thân">Bán thân</SelectItem><SelectItem value="Toàn thân">Toàn thân</SelectItem></SelectContent></Select></div>
        </div>
      </Card>

      {/* Quick Prompt */}
      <Card className="p-6 space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground border-b pb-2">{t('studio.quick.title', '3. Prompt')}</h3>
        <div className="flex gap-2">
          <Input value={studioQuickPrompt} onChange={(e) => setStudioQuickPrompt(e.target.value)} placeholder={t('studio.quick.placeholder', 'mô tả...')} />
          <Button onClick={handleGeneratePrompt} disabled={isGeneratingPrompt} className="bg-yellow-500 hover:bg-yellow-600"><Sparkles className="w-4 h-4" /></Button>
        </div>
      </Card>

      {generatedPrompt && <Card className="p-6"><Textarea value={generatedPrompt} onChange={(e) => setGeneratedPrompt(e.target.value)} rows={6} /></Card>}

      {/* Actions */}
      <div className="space-y-3">
        <Button onClick={handleGeneratePrompt} disabled={isGeneratingPrompt || !studioFaceImage} className="w-full bg-purple-600">{isGeneratingPrompt ? <Loader2 className="w-4 h-4 animate-spin" /> : <><FileText className="w-4 h-4 mr-2" />{t('studio.action.generate_prompt', 'Tạo Prompt')}</>}</Button>
        <div className="grid grid-cols-2 gap-3">
          <Button onClick={() => handleCreateImages(1)} disabled={isCreatingImages || !studioFaceImage}><Image className="w-4 h-4 mr-2" />{t('studio.action.create_1', '1 ảnh')}</Button>
          <Button onClick={() => handleCreateImages(3)} disabled={isCreatingImages || !studioFaceImage}><Layers className="w-4 h-4 mr-2" />{t('studio.action.create_3', '3 ảnh')}</Button>
        </div>
      </div>

      {studioResults.length > 0 && (
        <Card className="p-6 space-y-4">
          <h3 className="font-semibold">{t('studio.results.title', 'Kết quả')}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {studioResults.map((url, i) => <div key={i}><img src={url} className="w-full rounded-lg" /><Button size="sm" className="mt-2 w-full"><Download className="w-4 h-4 mr-2" />Tải về</Button></div>)}
          </div>
        </Card>
      )}
    </div>
  );
};
