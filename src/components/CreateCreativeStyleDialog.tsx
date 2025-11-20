import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sparkles, Upload, Loader2, X, Maximize2, Check, ChevronRight, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { saveBilingualTranslations } from "@/lib/translationUtils";
import { Badge } from "@/components/ui/badge";
import { ImageCropDialog } from "@/components/ImageCropDialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface CreateCreativeStyleDialogProps {
  onStyleCreated: () => void;
}

type WizardStep = 1 | 2 | 3 | 4;

const CATEGORIES = [
  "Portrait",
  "Landscape",
  "Abstract",
  "Anime",
  "Animals",
  "Realistic",
  "Artistic",
  "Fantasy",
  "Sci-Fi",
  "Cyberpunk",
  "Vintage",
  "Modern",
  "Other"
];

export function CreateCreativeStyleDialog({ onStyleCreated }: CreateCreativeStyleDialogProps) {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [imageToEdit, setImageToEdit] = useState<string | null>(null);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);


  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      if (!validTypes.includes(file.type)) {
        toast.error("Định dạng không hỗ trợ! Vui lòng chọn file JPG, PNG hoặc WEBP.");
        return;
      }
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (file.size > maxSize) {
        toast.error("Kích thước file quá lớn! Vui lòng chọn ảnh nhỏ hơn 5MB.");
        return;
      }
      
      // Check pending styles limit before allowing upload
      if (user) {
        try {
          const { data, error } = await supabase
            .from('creative_styles')
            .select('id')
            .eq('user_id', user.id)
            .eq('is_approved', false);

          if (error) throw error;
          
          if (data && data.length >= 5) {
            toast.error("Bạn đã có 5 mẫu đang chờ duyệt. Vui lòng đợi admin xét duyệt trước khi tạo mẫu mới.");
            return;
          }
        } catch (error: any) {
          console.error('Error checking pending styles:', error);
          toast.error("Không thể kiểm tra số lượng mẫu pending");
          return;
        }
      }
      
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = async (event) => {
        const preview = event.target?.result as string;
        setImagePreview(preview);
        
        // Auto-analyze after image is loaded using Image to Prompt algorithm
        setIsAnalyzing(true);
        try {
          const { data, error } = await supabase.functions.invoke('analyze-image-prompt', {
            body: {
              imageUrl: preview,
              language: language === 'vi' ? 'vi' : 'en'
            }
          });

          if (error) {
            console.error('Edge function error:', error);
            throw new Error(error.message || "Không thể kết nối đến server");
          }
          
          if (data?.error) {
            console.error('Server error:', data.error);
            throw new Error(data.error);
          }
          
          if (data?.prompt) {
            setPrompt(data.prompt);
            
            // Get AI suggestions for metadata
            const { data: suggestData, error: suggestError } = await supabase.functions.invoke('process-image', {
              body: {
                operation: 'suggest-metadata',
                prompt: data.prompt,
                language
              }
            });

            if (suggestError) {
              console.error('Suggest error:', suggestError);
              throw new Error(suggestError.message || "Không thể tạo gợi ý metadata");
            }
            
            if (suggestData?.error) {
              console.error('Suggest server error:', suggestData.error);
              throw new Error(suggestData.error);
            }
            
            if (suggestData?.name) {
              setName(suggestData.name);
              setDescription(suggestData.description || "");
              setCategory(suggestData.category || "");
              setTags(suggestData.tags || []);
              setCurrentStep(2); // Move to step 2
              toast.success("AI đã phân tích và gợi ý thông tin phong cách!");
            }
          } else {
            throw new Error("Không nhận được prompt từ phân tích");
          }
        } catch (error: any) {
          console.error('Error analyzing style:', error);
          const errorMessage = error.message || "Không thể phân tích phong cách. Vui lòng thử lại.";
          toast.error(errorMessage);
        } finally {
          setIsAnalyzing(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRegenerateSuggestions = async () => {
    if (!imagePreview || !prompt) {
      toast.error("Cần có ảnh và prompt để tạo lại gợi ý!");
      return;
    }

    setIsAnalyzing(true);
    try {
      // Reanalyze the image using Image to Prompt algorithm
      const { data, error } = await supabase.functions.invoke('analyze-image-prompt', {
        body: {
          imageUrl: imagePreview,
          language: language === 'vi' ? 'vi' : 'en'
        }
      });

      if (error) {
        console.error('Edge function error:', error);
        throw new Error(error.message || "Không thể kết nối đến server");
      }
      
      if (data?.error) {
        console.error('Server error:', data.error);
        throw new Error(data.error);
      }
      
      if (data?.prompt) {
        setPrompt(data.prompt);
        
        // Get new AI suggestions for metadata
        const { data: suggestData, error: suggestError } = await supabase.functions.invoke('process-image', {
          body: {
            operation: 'suggest-metadata',
            prompt: data.prompt,
            language
          }
        });

        if (suggestError) {
          console.error('Suggest error:', suggestError);
          throw new Error(suggestError.message || "Không thể tạo gợi ý metadata");
        }
        
        if (suggestData?.error) {
          console.error('Suggest server error:', suggestData.error);
          throw new Error(suggestData.error);
        }
        
        if (suggestData?.name) {
          setName(suggestData.name);
          setDescription(suggestData.description || "");
          setCategory(suggestData.category || "");
          setTags(suggestData.tags || []);
          toast.success("Đã tạo lại gợi ý thông tin phong cách!");
        }
      }
    } catch (error: any) {
      console.error('Error regenerating suggestions:', error);
      const errorMessage = error.message || "Không thể tạo lại gợi ý. Vui lòng thử lại.";
      toast.error(errorMessage);
    } finally {
      setIsAnalyzing(false);
    }
  };


  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Vui lòng đặt tên cho phong cách!");
      return;
    }
    if (!prompt.trim()) {
      toast.error("Vui lòng phân tích hoặc nhập prompt!");
      return;
    }
    if (!imageFile) {
      toast.error("Vui lòng chọn ảnh mẫu!");
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Vui lòng đăng nhập!");
        return;
      }

      // Upload image to storage with correct path format for RLS
      const fileName = `${user.id}/${Date.now()}-${imageFile.name}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('style-images')
        .upload(fileName, imageFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('style-images')
        .getPublicUrl(fileName);

      // Save to database with cleaned prompt
      const { data: styleData, error: dbError } = await supabase
        .from('creative_styles')
        .insert({
          user_id: user.id,
          name: name.trim(),
          description: description.trim() || null,
          prompt: prompt.trim(),
          image_url: publicUrl,
          category: category || null,
          tags: tags
        })
        .select('id')
        .single();

      if (dbError) throw dbError;

      // Auto-translate and save bilingual versions
      if (styleData?.id) {
        try {
          const translationFields: Record<string, string> = {
            name: name.trim(),
            description: description.trim(),
            prompt: prompt.trim()
          };
          
          // Add tags as comma-separated string if present
          if (tags.length > 0) {
            translationFields.tags = tags.join(', ');
          }
          
          await saveBilingualTranslations('creative_style', styleData.id, translationFields);
          console.log('✓ Bilingual translations saved for creative style');
        } catch (error) {
          console.error('Translation error:', error);
          // Don't fail the whole operation if translation fails
        }
      }

      // Show success dialog
      setCurrentStep(4);
      setShowSuccessDialog(true);
      onStyleCreated();
    } catch (error: any) {
      console.error('Error creating creative style:', error);
      toast.error(error.message || "Không thể tạo phong cách. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setCurrentStep(1);
    setName("");
    setDescription("");
    setPrompt("");
    setCategory("");
    setTags([]);
    setImageFile(null);
    setImagePreview(null);
  };

  const handleCroppedImage = (croppedImageUrl: string) => {
    setImagePreview(croppedImageUrl);
    // Convert back to File
    fetch(croppedImageUrl)
      .then(res => res.blob())
      .then(blob => {
        const file = new File([blob], imageFile?.name || 'cropped.jpg', { type: 'image/jpeg' });
        setImageFile(file);
      });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) resetForm();
      }}>
        <DialogTrigger asChild>
          <Button className="gap-2">
            <Sparkles className="w-4 h-4" />
            {t('create_style.button', 'Tạo phong cách mới')}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {t('create_style.title', 'Tạo phong cách sáng tạo')}
              <span className="text-sm font-normal text-muted-foreground">
                - {t('create_style.step', 'Bước')} {currentStep}/3
              </span>
            </DialogTitle>
          </DialogHeader>

          {/* Step Indicators */}
          <div className="flex items-center justify-between mb-4">
            {[1, 2, 3].map((step) => (
              <div key={step} className="flex items-center flex-1">
                <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                  step <= currentStep ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}>
                  {step < currentStep ? <Check className="w-4 h-4" /> : step}
                </div>
                {step < 3 && (
                  <div className={`flex-1 h-1 mx-2 ${
                    step < currentStep ? 'bg-primary' : 'bg-muted'
                  }`} />
                )}
              </div>
            ))}
          </div>

          <div className="space-y-4 py-4">
            {/* STEP 1: Upload & Analyze Image */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="text-center space-y-2">
                  <h3 className="text-lg font-semibold">{t('create_style.step1_title', 'Upload và phân tích ảnh')}</h3>
                  <p className="text-sm text-muted-foreground">
                    {t('create_style.step1_desc', 'Chọn ảnh mẫu để AI phân tích và gợi ý thông tin phong cách')}
                  </p>
                </div>

                <div className="space-y-2">
                  <input
                    id="creative-style-image"
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="sr-only"
                    disabled={isAnalyzing}
                  />
                  <label htmlFor="creative-style-image">
                    <Button 
                      variant="outline" 
                      className="w-full h-32"
                      asChild
                      disabled={isAnalyzing}
                    >
                      <span className="cursor-pointer flex flex-col items-center gap-2">
                        <Upload className="w-8 h-8" />
                        <span>{imageFile ? t('create_style.image_selected', '✓ Đã chọn ảnh') : t('create_style.select_image', 'Chọn ảnh mẫu')}</span>
                      </span>
                    </Button>
                  </label>

                  {imagePreview && (
                    <div className="relative border rounded-lg overflow-hidden group">
                      <img 
                        src={imagePreview} 
                        alt="Preview" 
                        className="w-full h-auto max-h-96 object-contain cursor-pointer" 
                        onClick={() => setExpandedImage(imagePreview)}
                      />
                      <div className="absolute top-2 right-2 flex gap-2">
                        <Button
                          variant="destructive"
                          size="icon"
                          className="h-8 w-8 rounded-full opacity-80 hover:opacity-100"
                          onClick={() => {
                            setImageFile(null);
                            setImagePreview(null);
                          }}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="bg-background/80 hover:bg-background"
                          onClick={() => setExpandedImage(imagePreview)}
                        >
                          <Maximize2 className="w-4 h-4" />
                        </Button>
                        {!isAnalyzing && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="bg-background/80 hover:bg-background"
                            onClick={() => {
                              setImageToEdit(imagePreview);
                              setCropDialogOpen(true);
                            }}
                          >
                            Crop
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {isAnalyzing && (
                    <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 text-center space-y-2">
                      <Loader2 className="w-8 h-8 mx-auto animate-spin text-primary" />
                      <p className="text-sm font-medium">{t('create_style.analyzing', 'Đang phân tích phong cách...')}</p>
                      <p className="text-xs text-muted-foreground">
                        {t('create_style.analyzing_desc', 'AI đang phân tích ảnh và tạo gợi ý (20-40 giây)')}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: AI Suggestions */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="text-center space-y-2">
                  <h3 className="text-lg font-semibold">{t('create_style.step2_title', 'Thông tin phong cách')}</h3>
                  <p className="text-sm text-muted-foreground">
                    {t('create_style.step2_desc', 'AI đã gợi ý thông tin dựa trên ảnh của bạn')}
                  </p>
                </div>

                {/* Image Preview */}
                {imagePreview && (
                  <div className="relative border rounded-lg overflow-hidden">
                    <img 
                      src={imagePreview} 
                      alt="Style preview" 
                      className="w-full h-auto max-h-48 object-contain cursor-pointer" 
                      onClick={() => setExpandedImage(imagePreview)}
                    />
                  </div>
                )}

                {/* Name */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    {t('create_style.name_field', 'Tên phong cách')}
                    <Badge variant="secondary" className="text-xs">{t('create_style.editable', 'Có thể chỉnh sửa')}</Badge>
                  </Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('create_style.name_placeholder', 'Nhập tên phong cách')}
                  />
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    {t('create_style.description_field', 'Mô tả ngắn')}
                    <Badge variant="secondary" className="text-xs">{t('create_style.editable', 'Có thể chỉnh sửa')}</Badge>
                  </Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t('create_style.description_placeholder', 'Nhập mô tả ngắn')}
                    rows={3}
                  />
                </div>

                {/* Category */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    {t('create_style.category_field', 'Danh mục')}
                    <Badge variant="secondary" className="text-xs">{t('create_style.editable', 'Có thể chỉnh sửa')}</Badge>
                  </Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder={t('create_style.category_placeholder', 'Chọn danh mục')} />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map(cat => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Tags */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    {t('create_style.tags_field', 'Tags (tùy chọn)')}
                    <Badge variant="secondary" className="text-xs">{t('create_style.editable', 'Có thể chỉnh sửa')}</Badge>
                  </Label>
                  <Input
                    value={tags.join(', ')}
                    onChange={(e) => setTags(e.target.value.split(',').map(t => t.trim()).filter(t => t))}
                    placeholder={t('create_style.tags_placeholder', 'Ví dụ: hiện đại, tối giản, nghệ thuật (phân cách bằng dấu phẩy)')}
                  />
                </div>

                {/* Prompt */}
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    {t('create_style.prompt_field', 'Prompt phong cách')}
                    <Badge variant="secondary" className="text-xs">{t('create_style.editable', 'Có thể chỉnh sửa')}</Badge>
                    <span className={`text-xs ml-auto ${prompt.length > 5000 ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
                      {prompt.length} / 5000
                    </span>
                  </Label>
                  <Textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder={t('create_style.prompt_placeholder', 'Mô tả chi tiết phong cách để AI xử lý')}
                    rows={8}
                    className={`font-mono text-xs ${prompt.length > 5000 ? 'border-destructive' : ''}`}
                  />
                  {prompt.length > 5000 && (
                    <p className="text-xs text-destructive">
                      Prompt vượt quá giới hạn 5000 ký tự. Vui lòng rút ngắn lại.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: Action Buttons */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <div className="text-center space-y-2">
                  <Check className="w-16 h-16 mx-auto text-primary" />
                  <h3 className="text-lg font-semibold">{t('create_style.step3_title', 'Sẵn sàng gửi phong cách')}</h3>
                  <p className="text-sm text-muted-foreground">
                    {t('create_style.step3_desc', 'Bạn có thể tạo lại gợi ý hoặc gửi phong cách vào thư viện')}
                  </p>
                </div>

                {imagePreview && (
                  <div className="relative border rounded-lg overflow-hidden">
                    <img 
                      src={imagePreview} 
                      alt="Final preview" 
                      className="w-full h-auto max-h-48 object-contain" 
                    />
                  </div>
                )}

                <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                  <p className="text-sm font-medium">{name}</p>
                  {description && <p className="text-xs text-muted-foreground">{description}</p>}
                  <div className="flex gap-2 flex-wrap">
                    {category && <Badge variant="secondary">{category}</Badge>}
                    {tags.slice(0, 3).map(tag => (
                      <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex gap-2 pt-4 border-t">
            {currentStep === 1 && (
              <Button 
                onClick={() => setOpen(false)}
                variant="outline"
                className="w-full"
              >
                {t('create_style.cancel', 'Hủy')}
              </Button>
            )}

            {currentStep === 2 && (
              <>
                <Button 
                  onClick={handleRegenerateSuggestions}
                  variant="outline"
                  disabled={isAnalyzing}
                  className="flex-1"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {t('create_style.regenerating', 'Đang tạo...')}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      {t('create_style.regenerate', 'Chạy thử lại')}
                    </>
                  )}
                </Button>
                <Button 
                  onClick={() => setCurrentStep(3)}
                  className="flex-1"
                >
                  {t('create_style.continue', 'Tiếp tục')}
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </>
            )}

            {currentStep === 3 && (
              <>
                <Button 
                  onClick={() => setCurrentStep(2)}
                  variant="outline"
                  className="flex-1"
                >
                  {t('create_style.back', 'Quay lại')}
                </Button>
                <Button 
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="flex-1 bg-gradient-to-r from-primary to-primary/80"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {t('create_style.submitting', 'Đang gửi...')}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      {t('create_style.submit', 'Gửi vào Thư viện')}
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Success Dialog */}
      <AlertDialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <div className="mx-auto mb-4">
              <Check className="w-16 h-16 text-primary" />
            </div>
            <AlertDialogTitle className="text-center">
              {t('create_style.success_title', 'Gửi phong cách thành công!')}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center space-y-2">
              <p>{t('create_style.success_message', 'Quản trị viên sẽ xem xét Mẫu sáng tạo này.')}</p>
              <p className="font-medium">{t('create_style.success_timeline', 'Phê duyệt tối đa trong 24 giờ.')}</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction 
              onClick={() => {
                setShowSuccessDialog(false);
                setOpen(false);
                resetForm();
              }}
              className="w-full"
            >
              {t('create_style.close', 'Đóng')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Image Crop Dialog */}
      {imageToEdit && (
        <ImageCropDialog
          open={cropDialogOpen}
          imageUrl={imageToEdit}
          onClose={() => {
            setCropDialogOpen(false);
            setImageToEdit(null);
          }}
          onConfirm={handleCroppedImage}
        />
      )}

      {/* Expanded Image Dialog */}
      {expandedImage && (
        <Dialog open={!!expandedImage} onOpenChange={() => setExpandedImage(null)}>
          <DialogContent className="max-w-[90vw] max-h-[90vh] p-2">
            <img 
              src={expandedImage || ""} 
              alt="Expanded view" 
              className="w-full h-full object-contain" 
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
