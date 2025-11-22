import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, X, Plus, Upload, Image as ImageIcon, Sparkles, AlertTriangle, Scissors } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { saveBilingualTranslations } from "@/lib/translationUtils";
import { validateImageForAI, formatFileSize, truncatePrompt } from "@/lib/imageValidation";
import { optimizeImage, formatBytes } from "@/lib/imageOptimization";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLanguage } from "@/contexts/LanguageContext";

interface EditCreativeStyleDialogProps {
  style: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStyleUpdated: () => void;
}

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

export function EditCreativeStyleDialog({ style, open, onOpenChange, onStyleUpdated }: EditCreativeStyleDialogProps) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");
  const [promptInstructions, setPromptInstructions] = useState("");
  const [originalPrompt, setOriginalPrompt] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [exampleImages, setExampleImages] = useState<Array<{ before: string; after: string }>>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [currentImageSignedUrl, setCurrentImageSignedUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isRegeneratingPrompt, setIsRegeneratingPrompt] = useState(false);
  const [imageValidation, setImageValidation] = useState<{ warning?: string; size?: number; format?: string } | null>(null);

  useEffect(() => {
    if (style) {
      setName(style.name || "");
      setDescription(style.description || "");
      setPrompt(style.prompt || "");
      setOriginalPrompt(style.prompt || "");
      setPromptInstructions("");
      setCategory(style.category || "");
      setTags(style.tags || []);
      setExampleImages(style.example_images || []);
      setImageUrl(style.image_url || "");
      setImagePreview(null);
      setImageFile(null);
      
      // Generate signed URL for current image if it's a storage path
      const loadCurrentImage = async () => {
        if (style.image_url && style.image_url.startsWith('creative-styles/')) {
          const { data, error } = await supabase.storage
            .from('style-images')
            .createSignedUrl(style.image_url, 3600);
          
          if (!error && data?.signedUrl) {
            setCurrentImageSignedUrl(data.signedUrl);
          }
        } else {
          setCurrentImageSignedUrl(style.image_url);
        }
      };
      loadCurrentImage();
    }
  }, [style]);

  const handleAddTag = () => {
    const trimmedTag = newTag.trim();
    if (trimmedTag && !tags.includes(trimmedTag)) {
      setTags([...tags, trimmedTag]);
      setNewTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleAddExamplePair = () => {
    setExampleImages([...exampleImages, { before: "", after: "" }]);
  };

  const handleRemoveExamplePair = (index: number) => {
    setExampleImages(exampleImages.filter((_, i) => i !== index));
  };

  const handleExampleChange = (index: number, field: 'before' | 'after', value: string) => {
    const updated = [...exampleImages];
    updated[index][field] = value;
    setExampleImages(updated);
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate image
    const validation = validateImageForAI(file);
    
    if (!validation.valid) {
      toast.error(validation.error || 'Ảnh không hợp lệ');
      return;
    }

    // Store validation info
    setImageValidation(validation.warning ? {
      warning: validation.warning,
      size: validation.size,
      format: validation.format
    } : null);

    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImageFile = () => {
    setImageFile(null);
    setImagePreview(null);
    setImageValidation(null);
  };

  const handleTruncatePrompt = async () => {
    if (prompt.length <= 5000) {
      toast.success('Prompt đã đủ ngắn gọn');
      return;
    }

    setIsOptimizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('optimize-prompt', {
        body: { 
          prompt, 
          maxLength: 5000,
          language: 'vi'
        }
      });

      if (error) throw error;

      if (data.wasOptimized) {
        setPrompt(data.optimizedPrompt);
        toast.success(`AI đã tối ưu từ ${data.originalLength} xuống ${data.optimizedLength} ký tự`);
      } else {
        toast.success('Prompt đã đủ ngắn gọn');
      }
    } catch (error: any) {
      console.error('Error optimizing prompt:', error);
      // Fallback to simple truncate
      const { truncated } = truncatePrompt(prompt, 5000);
      setPrompt(truncated);
      toast.success(`Đã rút gọn từ ${prompt.length} xuống ${truncated.length} ký tự`);
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleSynthesizePrompt = async () => {
    if (!originalPrompt) {
      toast.error('Không có prompt gốc để tổng hợp');
      return;
    }

    setIsSynthesizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('synthesize-style-prompt', {
        body: {
          analyzedPrompt: originalPrompt,
          userInstructions: promptInstructions,
          language: 'vi'
        }
      });

      if (error) throw error;

      if (data?.synthesizedPrompt) {
        setPrompt(data.synthesizedPrompt);
        toast.success('Đã tổng hợp prompt hoàn chỉnh');
      }
    } catch (error: any) {
      console.error('Error synthesizing prompt:', error);
      toast.error(error.message || 'Không thể tổng hợp prompt');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleRegeneratePrompt = async () => {
    const imageToAnalyze = imagePreview || currentImageSignedUrl;
    
    if (!imageToAnalyze) {
      toast.error('Không có ảnh để phân tích');
      return;
    }

    setIsRegeneratingPrompt(true);
    try {
      // Call analyze-image-prompt function (same as Image to Prompt)
      const { data, error } = await supabase.functions.invoke('analyze-image-prompt', {
        body: {
          imageUrl: imageToAnalyze,
          language: 'vi'
        }
      });

      if (error) throw error;

      if (data?.prompt) {
        setPrompt(data.prompt);
        setOriginalPrompt(data.prompt);
        toast.success('Đã tạo lại prompt từ ảnh!');
      }
    } catch (error: any) {
      console.error('Error regenerating prompt:', error);
      toast.error(error.message || 'Không thể phân tích ảnh');
    } finally {
      setIsRegeneratingPrompt(false);
    }
  };

  const uploadImageToStorage = async (file: File): Promise<string> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Vui lòng đăng nhập');

    const fileExt = file.name.split('.').pop();
    const fileName = `${user.id}/${style.id}-${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('style-images')
      .upload(fileName, file, { upsert: true });

    if (uploadError) throw uploadError;

    // Return the storage path, not URL (we'll generate signed URLs when needed)
    return fileName;
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Vui lòng nhập tên phong cách!");
      return;
    }
    if (!prompt.trim()) {
      toast.error("Vui lòng nhập prompt!");
      return;
    }

    setIsSubmitting(true);
    try {
      let finalImageUrl = imageUrl;

      // Upload new image if selected
      if (imageFile) {
        setIsUploadingImage(true);
        try {
          finalImageUrl = await uploadImageToStorage(imageFile);
          toast.success("Đã tải lên ảnh mới!");
        } catch (uploadError: any) {
          console.error('Error uploading image:', uploadError);
          toast.error("Không thể tải ảnh lên. Vui lòng thử lại.");
          setIsSubmitting(false);
          setIsUploadingImage(false);
          return;
        }
        setIsUploadingImage(false);
      }

      // Filter out empty example pairs
      const validExamples = exampleImages.filter(ex => ex.before.trim() && ex.after.trim());

      const { error } = await supabase
        .from('creative_styles')
        .update({
          name: name.trim(),
          description: description.trim() || null,
          prompt: prompt.trim(),
          category: category || null,
          tags: tags,
          example_images: validExamples,
          image_url: finalImageUrl
        })
        .eq('id', style.id);

      if (error) throw error;

      // Auto-translate and save bilingual versions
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
        
        await saveBilingualTranslations('creative_style', style.id, translationFields);
        console.log('✓ Bilingual translations updated for creative style');
      } catch (error) {
        console.error('Translation error:', error);
        // Don't fail the whole operation if translation fails
      }

      toast.success("Đã cập nhật phong cách!");
      onOpenChange(false);
      onStyleUpdated();
    } catch (error: any) {
      console.error('Error updating style:', error);
      toast.error(error.message || "Không thể cập nhật phong cách. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chỉnh sửa phong cách sáng tạo</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="edit-name">Tên phong cách *</Label>
            <Input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="edit-description">Mô tả</Label>
            <Textarea
              id="edit-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
            />
          </div>

          {/* Category */}
          <div className="space-y-2">
            <Label htmlFor="edit-category">Danh mục</Label>
            <select
              id="edit-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">-- Chọn danh mục --</option>
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <Label>Tags</Label>
            <div className="flex gap-2">
              <Input
                placeholder={t('edit_style.tag_placeholder')}
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
              />
              <Button type="button" onClick={handleAddTag} variant="secondary">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {tags.map(tag => (
                <Badge key={tag} variant="secondary" className="gap-1">
                  {tag}
                  <button onClick={() => handleRemoveTag(tag)} className="ml-1">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          {/* Prompt */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="edit-prompt">Prompt *</Label>
              <div className="flex items-center gap-2">
                <span className={`text-xs ${prompt.length > 5000 ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
                  {prompt.length} / 5000
                </span>
                {(currentImageSignedUrl || imagePreview) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleRegeneratePrompt}
                    disabled={isRegeneratingPrompt}
                    className="h-6 px-2 text-xs"
                  >
                    {isRegeneratingPrompt ? (
                      <>
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        Đang phân tích...
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-3 h-3 mr-1" />
                        Tạo lại Prompt
                      </>
                    )}
                  </Button>
                )}
                {prompt.length > 5000 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleTruncatePrompt}
                    disabled={isOptimizing}
                    className="h-6 px-2 text-xs"
                  >
                    {isOptimizing ? (
                      <>
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                        Đang tối ưu...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3 mr-1" />
                        Tối ưu AI
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
            <Textarea
              id="edit-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              className={`font-mono text-sm ${prompt.length > 5000 ? 'border-destructive' : ''}`}
            />
            {prompt.length > 5000 && (
              <p className="text-xs text-destructive flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Prompt quá dài! AI có thể từ chối xử lý. Nhấn &quot;Tối ưu AI&quot; để tự động rút ngắn với AI.
              </p>
            )}
          </div>

          {/* Prompt Instructions */}
          <div className="space-y-2">
            <Label htmlFor="edit-prompt-instructions">Chỉ dẫn bổ sung (tùy chọn)</Label>
            <Textarea
              id="edit-prompt-instructions"
              value={promptInstructions}
              onChange={(e) => setPromptInstructions(e.target.value)}
              placeholder={t('edit_style.instructions_placeholder')}
              rows={3}
              className="text-sm"
            />
            {promptInstructions && (
              <Button
                type="button"
                onClick={handleSynthesizePrompt}
                disabled={isSynthesizing}
                className="w-full"
                variant="outline"
              >
                {isSynthesizing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Đang tổng hợp...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Tổng hợp Prompt với AI
                  </>
                )}
              </Button>
            )}
          </div>

          {/* Style Illustration Image */}
          <div className="space-y-2">
            <Label>Ảnh minh họa phong cách</Label>
            
            {/* Current Image */}
            {currentImageSignedUrl && !imagePreview && (
              <div className="border rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-2">Ảnh hiện tại:</p>
                <img 
                  src={currentImageSignedUrl} 
                  alt="Current style" 
                  className="w-full h-48 object-cover rounded"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            )}

            {/* New Image Preview */}
            {imagePreview && (
              <div className="border rounded-lg p-3 space-y-2">
                <div className="flex justify-between items-center">
                  <p className="text-xs text-muted-foreground">Ảnh mới:</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleRemoveImageFile}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                {imageValidation?.warning && (
                  <Alert variant="default" className="border-yellow-500/50 bg-yellow-500/10">
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                    <AlertDescription className="text-sm">
                      {imageValidation.warning}
                      {imageValidation.size && ` (${formatFileSize(imageValidation.size)})`}
                    </AlertDescription>
                  </Alert>
                )}
                <img 
                  src={imagePreview} 
                  alt="New style preview" 
                  className="w-full h-48 object-cover rounded"
                />
              </div>
            )}

            {/* Upload Button */}
            <div className="flex gap-2">
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleImageFileSelect}
                className="hidden"
                id="style-image-upload"
                disabled={isOptimizing}
              />
              <label htmlFor="style-image-upload" className="flex-1">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  asChild
                  disabled={isOptimizing}
                >
                  <span>
                    <Upload className="w-4 h-4 mr-2" />
                    {imagePreview ? 'Chọn ảnh khác' : 'Tải ảnh lên để thay thế'}
                  </span>
                </Button>
              </label>
            </div>
            {isOptimizing ? (
              <p className="text-xs text-muted-foreground">
                ⏳ Đang tối ưu hóa ảnh...
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tải lên ảnh mới để ghi đè ảnh minh họa phong cách hiện tại. Định dạng: JPG, PNG, WEBP. Tối đa 10MB. Ảnh sẽ tự động tối ưu.
              </p>
            )}
          </div>

          {/* Example Images */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <Label>Ảnh ví dụ (Before/After)</Label>
              <Button type="button" size="sm" variant="outline" onClick={handleAddExamplePair}>
                <Plus className="w-4 h-4 mr-1" />
                Thêm cặp ảnh
              </Button>
            </div>
            <div className="space-y-3">
              {exampleImages.map((pair, index) => (
                <div key={index} className="border rounded-lg p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Cặp ảnh {index + 1}</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveExamplePair(index)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-xs">URL Before</Label>
                      <Input
                        placeholder={t('edit_style.url_placeholder')}
                        value={pair.before}
                        onChange={(e) => handleExampleChange(index, 'before', e.target.value)}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">URL After</Label>
                      <Input
                        placeholder={t('edit_style.url_placeholder')}
                        value={pair.after}
                        onChange={(e) => handleExampleChange(index, 'after', e.target.value)}
                        className="text-xs"
                      />
                    </div>
                  </div>
                  {pair.before && pair.after && (
                    <div className="grid grid-cols-2 gap-2">
                      <img src={pair.before} alt="Before" className="w-full h-24 object-cover rounded" />
                      <img src={pair.after} alt="After" className="w-full h-24 object-cover rounded" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <Button 
            onClick={handleSubmit} 
            disabled={isSubmitting || isUploadingImage || !name.trim() || !prompt.trim()}
            className="w-full"
          >
            {isSubmitting || isUploadingImage ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {isUploadingImage ? 'Đang tải ảnh lên...' : 'Đang lưu...'}
              </>
            ) : (
              "Lưu thay đổi"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
