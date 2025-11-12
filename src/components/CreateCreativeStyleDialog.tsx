import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Sparkles, Upload, Loader2, Wand2, X, Plus, Maximize2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Badge } from "@/components/ui/badge";
import { ImageCropDialog } from "@/components/ImageCropDialog";

interface CreateCreativeStyleDialogProps {
  onStyleCreated: () => void;
}

const CATEGORIES = [
  "Portrait",
  "Landscape",
  "Abstract",
  "Anime",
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
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [aiSuggested, setAiSuggested] = useState(false);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [imageToEdit, setImageToEdit] = useState<string | null>(null);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const { language } = useLanguage();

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
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = async (event) => {
        const preview = event.target?.result as string;
        setImagePreview(preview);
        
        // Auto-analyze after image is loaded
        setIsAnalyzing(true);
        try {
          const { data, error } = await supabase.functions.invoke('process-image', {
            body: {
              imageUrl: preview,
              operation: 'analyze-style',
              language
            }
          });

          if (error) throw error;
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

            if (suggestError) throw suggestError;
            if (suggestData?.name) {
              setName(suggestData.name);
              setDescription(suggestData.description || "");
              setCategory(suggestData.category || "");
              setTags(suggestData.tags || []);
              setAiSuggested(true);
              setIsEditMode(false);
              toast.success("AI đã gợi ý thông tin phong cách!");
            }
          } else {
            throw new Error("Không nhận được prompt từ phân tích");
          }
        } catch (error: any) {
          console.error('Error analyzing style:', error);
          toast.error(error.message || "Không thể phân tích phong cách. Vui lòng thử lại.");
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
      // Get AI suggestions for metadata
      const { data: suggestData, error: suggestError } = await supabase.functions.invoke('process-image', {
        body: {
          operation: 'suggest-metadata',
          prompt: prompt,
          language
        }
      });

      if (suggestError) throw suggestError;
      if (suggestData?.name) {
        setName(suggestData.name);
        setDescription(suggestData.description || "");
        setCategory(suggestData.category || "");
        setTags(suggestData.tags || []);
        setAiSuggested(true);
        setIsEditMode(false);
        toast.success("Đã tạo lại gợi ý thông tin phong cách!");
      } else {
        throw new Error("Không nhận được gợi ý từ AI");
      }
    } catch (error: any) {
      console.error('Error regenerating suggestions:', error);
      toast.error(error.message || "Không thể tạo lại gợi ý. Vui lòng thử lại.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyze = async () => {
    if (!imageFile || !imagePreview) {
      toast.error("Vui lòng chọn ảnh mẫu!");
      return;
    }

    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: {
          imageUrl: imagePreview,
          operation: 'analyze-style',
          language
        }
      });

      if (error) throw error;
      if (data?.prompt) {
        setPrompt(data.prompt);
        toast.success("Đã phân tích phong cách thành công!");
      } else {
        throw new Error("Không nhận được prompt từ phân tích");
      }
    } catch (error: any) {
      console.error('Error analyzing style:', error);
      toast.error(error.message || "Không thể phân tích phong cách. Vui lòng thử lại.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTest = async () => {
    if (!prompt.trim()) {
      toast.error("Vui lòng phân tích hoặc nhập prompt trước!");
      return;
    }

    // For testing, we need a sample image - using the uploaded image itself
    if (!imagePreview) {
      toast.error("Cần ảnh mẫu để test!");
      return;
    }

    setIsTesting(true);
    try {
      const { data, error } = await supabase.functions.invoke('process-image', {
        body: {
          imageUrl: imagePreview,
          operation: 'trend',
          prompt: prompt,
          language
        }
      });

      if (error) throw error;
      if (data?.processedImageUrl) {
        setTestResult(data.processedImageUrl);
        toast.success("Test thành công!");
      } else {
        throw new Error("Không nhận được kết quả test");
      }
    } catch (error: any) {
      console.error('Error testing style:', error);
      toast.error(error.message || "Không thể test phong cách. Vui lòng thử lại.");
    } finally {
      setIsTesting(false);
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

      // Upload image to storage
      const fileName = `creative-styles/${user.id}/${Date.now()}-${imageFile.name}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('style-images')
        .upload(fileName, imageFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('style-images')
        .getPublicUrl(fileName);

      // Append important instruction to prompt
      const finalPrompt = `${prompt.trim()}\n\n⚠️ GHI CHÚ QUAN TRỌNG: Giữ nguyên bối cảnh cơ bản, thay nhân vật trong mẫu bằng nhân vật trong ảnh tham chiếu với tư thế và bố cục từ ảnh gốc hài hòa, phù hợp.`;

      // Save to database
      const { error: dbError } = await supabase
        .from('creative_styles')
        .insert({
          user_id: user.id,
          name: name.trim(),
          description: description.trim() || null,
          prompt: finalPrompt,
          image_url: publicUrl,
          category: category || null,
          tags: tags
        });

      if (dbError) throw dbError;

      toast.success("Đã gửi phong cách! Chờ admin phê duyệt.");
      setOpen(false);
      resetForm();
      onStyleCreated();
    } catch (error: any) {
      console.error('Error creating creative style:', error);
      toast.error(error.message || "Không thể tạo phong cách. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setName("");
    setDescription("");
    setPrompt("");
    setCategory("");
    setTags([]);
    setImageFile(null);
    setImagePreview(null);
    setTestResult(null);
    setAiSuggested(false);
    setIsEditMode(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Sparkles className="w-4 h-4" />
          Tạo phong cách mới
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tạo phong cách sáng tạo</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {/* Image Upload */}
          <div className="space-y-2">
            <Label>Ảnh mẫu phong cách *</Label>
            <input
              id="creative-style-image"
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="sr-only"
              disabled={aiSuggested && !isEditMode}
            />
            <label htmlFor="creative-style-image">
              <Button 
                variant="outline" 
                className="w-full" 
                asChild
                disabled={aiSuggested && !isEditMode}
              >
                <span className="cursor-pointer">
                  <Upload className="w-4 h-4 mr-2" />
                  {imageFile ? "✓ Đã chọn ảnh" : "Chọn ảnh mẫu"}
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
                    variant="ghost"
                    size="sm"
                    className="bg-background/80 hover:bg-background"
                    onClick={() => setExpandedImage(imagePreview)}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </Button>
                  {(!aiSuggested || isEditMode) && (
                    <>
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
                      <Button
                        variant="ghost"
                        size="sm"
                        className="bg-background/80 hover:bg-background"
                        onClick={() => {
                          setImageFile(null);
                          setImagePreview(null);
                          setPrompt("");
                          setTestResult(null);
                          setAiSuggested(false);
                          setIsEditMode(false);
                        }}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}
            {isAnalyzing && (
              <div className="bg-muted/50 rounded-lg p-3 text-sm text-muted-foreground text-center">
                <Loader2 className="w-4 h-4 inline-block mr-2 animate-spin" />
                Đang phân tích phong cách và gợi ý thông tin... (Ước tính: 20-40 giây)
              </div>
            )}
          </div>

          {/* AI Suggestions Display (Read-only mode) */}
          {aiSuggested && !isEditMode && (
            <>
              {/* Name */}
              <div className="space-y-2">
                <Label>Tên phong cách (AI gợi ý)</Label>
                <div className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm">
                  {name}
                </div>
              </div>

              {/* Description */}
              {description && (
                <div className="space-y-2">
                  <Label>Mô tả ngắn (AI gợi ý)</Label>
                  <div className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm">
                    {description}
                  </div>
                </div>
              )}

              {/* Category */}
              {category && (
                <div className="space-y-2">
                  <Label>Danh mục (AI gợi ý)</Label>
                  <div className="flex gap-2">
                    <Badge variant="secondary" className="text-sm">
                      {category}
                    </Badge>
                  </div>
                </div>
              )}

              {/* Tags */}
              {tags.length > 0 && (
                <div className="space-y-2">
                  <Label>Tags (AI gợi ý)</Label>
                  <div className="flex flex-wrap gap-2">
                    {tags.map(tag => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Prompt */}
              <div className="space-y-2">
                <Label>Prompt phong cách (AI phân tích)</Label>
                <div className="rounded-md border border-input bg-muted/30 px-3 py-2 text-sm font-mono max-h-32 overflow-y-auto">
                  {prompt}
                </div>
              </div>

              {/* Test Button */}
              <Button 
                onClick={handleTest} 
                disabled={isTesting}
                className="w-full"
                variant="outline"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Đang test...
                  </>
                ) : (
                  "Chạy thử"
                )}
              </Button>

              {/* Test Result */}
              {testResult && (
                <div className="space-y-2">
                  <Label>Kết quả test</Label>
                  <div className="relative border rounded-lg overflow-hidden group">
                    <img 
                      src={testResult} 
                      alt="Test result" 
                      className="w-full h-auto max-h-96 object-contain cursor-pointer" 
                      onClick={() => setExpandedImage(testResult)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute top-2 right-2 bg-background/80 hover:bg-background"
                      onClick={() => setExpandedImage(testResult)}
                    >
                      <Maximize2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2">
                <Button 
                  onClick={handleRegenerateSuggestions} 
                  variant="outline"
                  disabled={isAnalyzing}
                  className="flex-1"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Đang tạo lại...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4 mr-2" />
                      Sửa lại mẫu
                    </>
                  )}
                </Button>
                <Button 
                  onClick={() => setIsEditMode(true)} 
                  variant="outline"
                  className="flex-1"
                >
                  Sửa thủ công
                </Button>
                <Button 
                  onClick={handleSubmit} 
                  disabled={isSubmitting}
                  className="flex-1 bg-gradient-primary"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Đang gửi...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Gửi vào Thư viện
                    </>
                  )}
                </Button>
              </div>
            </>
          )}

          {/* Edit Mode or Initial State */}
          {(!aiSuggested || isEditMode) && !isAnalyzing && (
            <>
              {/* Prompt */}
              <div className="space-y-2">
                <Label htmlFor="prompt">Prompt phong cách *</Label>
                <Textarea
                  id="prompt"
                  placeholder="Prompt sẽ được tự động tạo sau khi phân tích..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={4}
                  className="font-mono text-sm"
                />
              </div>

              {/* Test Button */}
              <Button 
                onClick={handleTest} 
                disabled={!prompt.trim() || isTesting}
                className="w-full"
                variant="outline"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Đang test...
                  </>
                ) : (
                  "Chạy thử"
                )}
              </Button>

              {/* Test Result */}
              {testResult && (
                <div className="space-y-2">
                  <Label>Kết quả test</Label>
                  <div className="relative border rounded-lg overflow-hidden group">
                    <img 
                      src={testResult} 
                      alt="Test result" 
                      className="w-full h-auto max-h-96 object-contain cursor-pointer" 
                      onClick={() => setExpandedImage(testResult)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="absolute top-2 right-2 bg-background/80 hover:bg-background"
                      onClick={() => setExpandedImage(testResult)}
                    >
                      <Maximize2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Name */}
              <div className="space-y-2">
                <Label htmlFor="style-name">Tên phong cách *</Label>
                <Input
                  id="style-name"
                  placeholder="VD: Phong cách Anime Cyberpunk"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="style-description">Mô tả ngắn</Label>
                <Textarea
                  id="style-description"
                  placeholder="Mô tả chi tiết về phong cách của bạn..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  maxLength={500}
                />
              </div>

              {/* Category - Tag Selection */}
              <div className="space-y-2">
                <Label>Danh mục</Label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map(cat => (
                    <Badge 
                      key={cat} 
                      variant={category === cat ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => setCategory(category === cat ? "" : cat)}
                    >
                      {cat}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <Label>Tags (tùy chọn)</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Nhập tag..."
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                  />
                  <Button type="button" onClick={handleAddTag} variant="secondary" size="sm">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {tags.length > 0 && (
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
                )}
              </div>

              {/* Action Buttons - Always show after test result and AI suggestions */}
              {testResult && prompt && (
                <div className="flex gap-2 pt-4 border-t">
                  <Button 
                    onClick={handleRegenerateSuggestions} 
                    variant="outline"
                    disabled={isAnalyzing}
                    className="flex-1"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Đang tạo lại...
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-4 h-4 mr-2" />
                        Sửa lại mẫu
                      </>
                    )}
                  </Button>
                  {isEditMode ? (
                    <>
                      <Button 
                        onClick={() => setIsEditMode(false)} 
                        variant="outline"
                        className="flex-1"
                      >
                        Hủy
                      </Button>
                      <Button 
                        onClick={handleSubmit} 
                        disabled={isSubmitting || !name.trim() || !prompt.trim() || !imageFile}
                        className="flex-1 bg-gradient-primary"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Đang gửi...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 mr-2" />
                            Gửi vào Thư viện
                          </>
                        )}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button 
                        onClick={() => setIsEditMode(true)} 
                        variant="outline"
                        className="flex-1"
                      >
                        Sửa thủ công
                      </Button>
                      <Button 
                        onClick={handleSubmit} 
                        disabled={isSubmitting || !name.trim() || !prompt.trim() || !imageFile}
                        className="flex-1 bg-gradient-primary"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Đang gửi...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 mr-2" />
                            Gửi vào Thư viện
                          </>
                        )}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {!aiSuggested && !isAnalyzing && (
            <p className="text-xs text-muted-foreground text-center">
              Phong cách của bạn sẽ được admin xem xét và phê duyệt trước khi hiển thị công khai.
            </p>
          )}
        </div>
      </DialogContent>

      {/* Image Crop Dialog */}
      {imageToEdit && (
        <ImageCropDialog
          open={cropDialogOpen}
          imageUrl={imageToEdit}
          onClose={() => {
            setCropDialogOpen(false);
            setImageToEdit(null);
          }}
          onConfirm={(croppedUrl) => {
            setImagePreview(croppedUrl);
            // Convert base64 to file
            fetch(croppedUrl)
              .then(res => res.blob())
              .then(blob => {
                const file = new File([blob], imageFile?.name || "cropped.jpg", { type: "image/jpeg" });
                setImageFile(file);
              });
            setCropDialogOpen(false);
            setImageToEdit(null);
            toast.success("Đã cắt ảnh thành công!");
          }}
        />
      )}

      {/* Expanded Image Dialog */}
      <Dialog open={!!expandedImage} onOpenChange={() => setExpandedImage(null)}>
        <DialogContent className="max-w-[90vw] max-h-[90vh] p-2">
          <img 
            src={expandedImage || ""} 
            alt="Expanded view" 
            className="w-full h-full object-contain" 
          />
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
