import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Upload, Sparkles, Loader2, Image as ImageIcon, AlertTriangle, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { saveBilingualTranslations } from "@/lib/translationUtils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CollectionManagement } from "@/components/CollectionManagement";
import { validateImageForAI, formatFileSize, truncatePrompt } from "@/lib/imageValidation";
import { optimizeImage, isFormatUnsupported, formatBytes } from "@/lib/imageOptimization";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

const AdminCreativeLibrary = () => {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    prompt: "",
    promptInstructions: "",
    tags: "",
    category: "",
  });
  const [analyzedPrompt, setAnalyzedPrompt] = useState("");
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [imageValidation, setImageValidation] = useState<{ warning?: string; size?: number; format?: string } | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate image before proceeding
    const validation = validateImageForAI(file);
    
    if (!validation.valid) {
      if (validation.formatUnsupported) {
        toast({
          variant: "destructive",
          title: language === "vi" ? "Định dạng không hỗ trợ" : "Unsupported format",
          description: validation.error,
        });
      } else {
        toast({
          variant: "destructive",
          title: language === "vi" ? "Lỗi" : "Error",
          description: validation.error,
        });
      }
      return;
    }

    // Store validation info for display
    setImageValidation(validation.warning ? {
      warning: validation.warning,
      size: validation.size,
      format: validation.format
    } : null);

    // Optimize image if it's large
    setIsOptimizing(true);
    try {
      const optimizationResult = await optimizeImage(file, {
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.85,
        maxSizeMB: 5
      });

      if (optimizationResult.wasOptimized) {
        const savedBytes = optimizationResult.originalSize - optimizationResult.optimizedSize;
        const savedPercent = Math.round((savedBytes / optimizationResult.originalSize) * 100);
        toast({
          title: language === 'vi' ? '✅ Đã tối ưu ảnh' : '✅ Image optimized',
          description: `${formatBytes(savedBytes)} (${savedPercent}%) - ${formatBytes(optimizationResult.originalSize)} → ${formatBytes(optimizationResult.optimizedSize)}`
        });
      }

      // Create optimized file
      const optimizedFile = new File(
        [optimizationResult.blob],
        file.name,
        { type: optimizationResult.blob.type }
      );

      setSelectedImage(optimizedFile);
      const previewUrl = URL.createObjectURL(optimizedFile);
      setPreviewUrl(previewUrl);
      
      // Auto-analyze after image selection
      setIsAnalyzing(true);
      const base64Image = optimizationResult.dataUrl;

      const { data, error } = await supabase.functions.invoke("process-image", {
        body: { 
          imageUrl: base64Image,
          operation: 'analyze-style',
          language
        },
      });

      if (error) throw error;

      if (data?.prompt) {
        const { data: suggestData, error: suggestError } = await supabase.functions.invoke('process-image', {
          body: {
            operation: 'suggest-metadata',
            prompt: data.prompt,
            language
          }
        });

        if (suggestError) {
          console.error('Metadata suggestion error:', suggestError);
        }

        setAnalyzedPrompt(data.prompt);
        setFormData(prev => ({
          ...prev,
          name: suggestData?.name || data.name || prev.name,
          prompt: data.prompt,
          promptInstructions: "",
          description: suggestData?.description || data.description || prev.description,
          tags: suggestData?.tags?.join(", ") || data.tags?.join(", ") || prev.tags,
          category: suggestData?.category || data.category || prev.category,
        }));

        toast({
          title: language === "vi" ? "Thành công" : "Success",
          description: language === "vi" 
            ? "Đã phân tích ảnh và tạo prompt tự động" 
            : "Image analyzed and prompt generated automatically",
        });
      }
    } catch (error: any) {
      console.error('Image optimization or analysis error:', error);
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: language === "vi" ? "Không thể tối ưu hoặc phân tích ảnh" : "Failed to optimize or analyze image",
      });
    } finally {
      setIsAnalyzing(false);
      setIsOptimizing(false);
    }
  };

  const handleTruncatePrompt = async () => {
    if (formData.prompt.length <= 2500) {
      toast({
        title: language === "vi" ? "Không cần tối ưu" : "No optimization needed",
        description: language === "vi" ? "Prompt đã đủ ngắn gọn" : "Prompt is already concise",
      });
      return;
    }

    setIsOptimizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('optimize-prompt', {
        body: { 
          prompt: formData.prompt, 
          maxLength: 2500,
          language
        }
      });

      if (error) throw error;

      if (data.wasOptimized) {
        setFormData(prev => ({ ...prev, prompt: data.optimizedPrompt }));
        toast({
          title: language === "vi" ? "Đã tối ưu" : "Optimized",
          description: language === "vi"
            ? `AI đã tối ưu từ ${data.originalLength} xuống ${data.optimizedLength} ký tự` 
            : `AI optimized from ${data.originalLength} to ${data.optimizedLength} characters`,
        });
      } else {
        toast({
          title: language === "vi" ? "Không cần tối ưu" : "No optimization needed",
          description: language === "vi" ? "Prompt đã đủ ngắn gọn" : "Prompt is already concise",
        });
      }
    } catch (error: any) {
      console.error('Error optimizing prompt:', error);
      // Fallback to simple truncate
      const { truncated } = truncatePrompt(formData.prompt, 2500);
      setFormData(prev => ({ ...prev, prompt: truncated }));
      toast({
        title: language === "vi" ? "Đã rút gọn" : "Truncated",
        description: language === "vi"
          ? `Đã rút gọn từ ${formData.prompt.length} xuống ${truncated.length} ký tự`
          : `Truncated from ${formData.prompt.length} to ${truncated.length} characters`,
      });
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleSynthesizePrompt = async () => {
    if (!analyzedPrompt) {
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: language === "vi" 
          ? "Chưa có prompt phân tích. Vui lòng upload ảnh trước." 
          : "No analyzed prompt. Please upload an image first.",
      });
      return;
    }

    setIsSynthesizing(true);
    try {
      const { data, error } = await supabase.functions.invoke('synthesize-style-prompt', {
        body: {
          analyzedPrompt,
          userInstructions: formData.promptInstructions,
          language
        }
      });

      if (error) throw error;

      if (data?.synthesizedPrompt) {
        setFormData(prev => ({
          ...prev,
          prompt: data.synthesizedPrompt
        }));

        toast({
          title: language === "vi" ? "Thành công" : "Success",
          description: language === "vi" 
            ? "Đã tổng hợp prompt hoàn chỉnh" 
            : "Prompt synthesized successfully",
        });
      }
    } catch (error: any) {
      console.error('Error synthesizing prompt:', error);
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: error.message || (language === "vi" 
          ? "Không thể tổng hợp prompt" 
          : "Failed to synthesize prompt"),
      });
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedImage) {
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: language === "vi" ? "Vui lòng chọn ảnh" : "Please select an image",
      });
      return;
    }

    if (!formData.name || !formData.prompt) {
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: language === "vi" 
          ? "Vui lòng điền tên và prompt" 
          : "Please fill in name and prompt",
      });
      return;
    }

    setIsUploading(true);
    try {
      // Get current user (needed for RLS-compliant storage path)
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      // Upload image to storage (path must start with user.id to satisfy RLS)
      const fileExt = selectedImage.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${user.id}/creative-library/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("style-images")
        .upload(filePath, selectedImage);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from("style-images")
        .getPublicUrl(filePath);

      // Insert into creative_styles table
      const { data: styleData, error: insertError } = await supabase
        .from("creative_styles")
        .insert({
          name: formData.name,
          description: formData.description || null,
          prompt: formData.prompt,
          tags: formData.tags ? formData.tags.split(",").map(t => t.trim()) : [],
          category: formData.category || null,
          image_url: publicUrl,
          user_id: user.id,
          is_approved: true, // Admin uploads are auto-approved
          is_featured: false,
        })
        .select('id')
        .single();

      if (insertError) throw insertError;

      // Auto-translate and save bilingual versions
      if (styleData?.id) {
        try {
          await saveBilingualTranslations('creative_style', styleData.id, {
            name: formData.name,
            description: formData.description || ''
          });
          console.log('✓ Bilingual translations saved for creative style');
        } catch (error) {
          console.error('Translation error:', error);
          // Don't fail the whole operation if translation fails
        }
      }

      toast({
        title: language === "vi" ? "Thành công" : "Success",
        description: language === "vi" 
          ? "Đã thêm vào thư viện sáng tạo" 
          : "Added to creative library",
      });

      // Reset form
      setFormData({
        name: "",
        description: "",
        prompt: "",
        promptInstructions: "",
        tags: "",
        category: "",
      });
      setSelectedImage(null);
      setPreviewUrl("");
      setAnalyzedPrompt("");

    } catch (error: any) {
      console.error("Error uploading:", error);
      toast({
        variant: "destructive",
        title: language === "vi" ? "Lỗi" : "Error",
        description: error.message || (language === "vi" 
          ? "Không thể tải lên" 
          : "Failed to upload"),
      });
    } finally {
      setIsUploading(false);
    }
  };

  const content = {
    vi: {
      title: "Thêm Vào Thư Viện Sáng Tạo",
      subtitle: "Upload ảnh và tạo prompt để thêm vào thư viện phong cách sáng tạo",
      selectImage: "Chọn Ảnh",
      analyzeWithAI: "Phân Tích Bằng AI",
      name: "Tên Phong Cách",
      namePlaceholder: "Ví dụ: Anime Style, Watercolor Art...",
      description: "Mô Tả",
      descriptionPlaceholder: "Mô tả chi tiết về phong cách này...",
      prompt: "Prompt",
      promptPlaceholder: "Prompt để tái tạo phong cách này...",
      tags: "Tags",
      tagsPlaceholder: "anime, art, vibrant (phân cách bằng dấu phẩy)",
      category: "Danh Mục",
      categoryPlaceholder: "Ví dụ: Art, Photography, Design...",
      preview: "Xem Trước",
      submit: "Thêm Vào Thư Viện",
      analyzing: "Đang phân tích...",
      uploading: "Đang tải lên...",
    },
    en: {
      title: "Add to Creative Library",
      subtitle: "Upload images and create prompts to add to the creative style library",
      selectImage: "Select Image",
      analyzeWithAI: "Analyze with AI",
      name: "Style Name",
      namePlaceholder: "E.g: Anime Style, Watercolor Art...",
      description: "Description",
      descriptionPlaceholder: "Detailed description of this style...",
      prompt: "Prompt",
      promptPlaceholder: "Prompt to recreate this style...",
      tags: "Tags",
      tagsPlaceholder: "anime, art, vibrant (comma separated)",
      category: "Category",
      categoryPlaceholder: "E.g: Art, Photography, Design...",
      preview: "Preview",
      submit: "Add to Library",
      analyzing: "Analyzing...",
      uploading: "Uploading...",
    },
  };

  const t = content[language];

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 text-foreground">{t.title}</h1>
          <p className="text-muted-foreground">{t.subtitle}</p>
        </div>

        <Tabs defaultValue="styles" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="styles">
              {language === "vi" ? "Thêm Phong Cách" : "Add Styles"}
            </TabsTrigger>
            <TabsTrigger value="collections">
              {language === "vi" ? "Bộ Sưu Tập" : "Collections"}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="styles">
            <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5" />
                {t.selectImage}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleImageSelect}
                  className="cursor-pointer"
                  disabled={isOptimizing || isAnalyzing}
                />
                {isOptimizing && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {language === 'vi' ? '⏳ Đang tối ưu hóa ảnh...' : '⏳ Optimizing image...'}
                  </p>
                )}
                {!isOptimizing && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {language === "vi" 
                      ? "JPG, PNG, WEBP. Tối đa 10MB. Ảnh sẽ tự động tối ưu." 
                      : "JPG, PNG, WEBP. Max 10MB. Images will be auto-optimized."}
                  </p>
                )}
                {imageValidation?.warning && (
                  <Alert variant="default" className="border-yellow-500/50 bg-yellow-500/10 mt-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                    <AlertDescription>
                      {imageValidation.warning}
                      {imageValidation.size && ` (${formatFileSize(imageValidation.size)})`}
                    </AlertDescription>
                  </Alert>
                )}
              </div>

              {previewUrl && (
                <div className="space-y-3">
                  <Label>{t.preview}</Label>
                  {imageValidation?.warning && (
                    <Alert variant="default" className="border-yellow-500/50 bg-yellow-500/10">
                      <AlertTriangle className="h-4 w-4 text-yellow-600" />
                      <AlertDescription className="text-sm">
                        {imageValidation.warning}
                        {imageValidation.size && ` (${formatFileSize(imageValidation.size)})`}
                      </AlertDescription>
                    </Alert>
                  )}
                  <div className="relative w-full h-64 rounded-lg overflow-hidden border">
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="w-full h-full object-contain bg-muted"
                    />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2 h-8 w-8 rounded-full opacity-80 hover:opacity-100"
                      onClick={() => {
                        setSelectedImage(null);
                        setPreviewUrl("");
                        setImageValidation(null);
                      }}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                    {isAnalyzing && (
                      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center">
                        <div className="flex items-center gap-2 text-foreground">
                          <Loader2 className="w-5 h-5 animate-spin" />
                          <span>{language === "vi" ? "Đang phân tích..." : "Analyzing..."}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{language === "vi" ? "Thông Tin Phong Cách" : "Style Information"}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">{t.name} *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder={t.namePlaceholder}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">{t.description}</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={t.descriptionPlaceholder}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="prompt">{t.prompt} *</Label>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs ${formData.prompt.length > 2500 ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>
                      {formData.prompt.length} / 2500
                    </span>
                    {formData.prompt.length > 2500 && (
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
                            {language === 'vi' ? 'Đang tối ưu...' : 'Optimizing...'}
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3 mr-1" />
                            {language === 'vi' ? 'Tối ưu AI' : 'AI Optimize'}
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
                <Textarea
                  id="prompt"
                  value={formData.prompt}
                  onChange={(e) => setFormData(prev => ({ ...prev, prompt: e.target.value }))}
                  placeholder={t.promptPlaceholder}
                  rows={4}
                  required
                  className={formData.prompt.length > 2500 ? 'border-destructive' : ''}
                />
                {formData.prompt.length > 2500 && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {language === 'vi' 
                      ? 'Prompt quá dài! AI có thể từ chối xử lý. Nhấn "Tối ưu AI" để tự động rút ngắn với AI.' 
                      : 'Prompt too long! AI may reject processing. Click "AI Optimize" to auto-shorten with AI.'}
                  </p>
                )}
                {analyzedPrompt && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {language === 'vi' 
                      ? '💡 Đây là prompt đã phân tích từ ảnh. Thêm chỉ dẫn bên dưới để tối ưu hóa.' 
                      : '💡 This is the analyzed prompt. Add instructions below to optimize it.'}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="promptInstructions">
                  {language === 'vi' ? 'Chỉ dẫn bổ sung (tùy chọn)' : 'Additional Instructions (Optional)'}
                </Label>
                <Textarea
                  id="promptInstructions"
                  value={formData.promptInstructions}
                  onChange={(e) => setFormData(prev => ({ ...prev, promptInstructions: e.target.value }))}
                  placeholder={language === 'vi' 
                    ? 'Ví dụ: Tăng độ sáng, thêm hiệu ứng bokeh, nhấn mạnh màu xanh...' 
                    : 'Example: Increase brightness, add bokeh effect, emphasize blue colors...'}
                  rows={3}
                />
                {formData.promptInstructions && (
                  <Button
                    type="button"
                    onClick={handleSynthesizePrompt}
                    disabled={isSynthesizing || !analyzedPrompt}
                    className="w-full"
                    variant="outline"
                  >
                    {isSynthesizing ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {language === 'vi' ? 'Đang tổng hợp...' : 'Synthesizing...'}
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {language === 'vi' ? 'Tổng hợp Prompt với AI' : 'Synthesize Prompt with AI'}
                      </>
                    )}
                  </Button>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="tags">{t.tags}</Label>
                <Input
                  id="tags"
                  value={formData.tags}
                  onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
                  placeholder={t.tagsPlaceholder}
                />
                {formData.tags && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.tags.split(",").map((tag, index) => (
                      <Badge key={index} variant="secondary">
                        {tag.trim()}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">{t.category}</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t.categoryPlaceholder} />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Button
            type="submit"
            disabled={isUploading || !selectedImage}
            className="w-full"
            size="lg"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {t.uploading}
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                {t.submit}
              </>
            )}
          </Button>
        </form>
          </TabsContent>

          <TabsContent value="collections">
            <CollectionManagement />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminCreativeLibrary;
