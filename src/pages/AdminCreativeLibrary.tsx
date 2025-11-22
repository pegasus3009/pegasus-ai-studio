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
  const { language, t } = useLanguage();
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
          title: t('admin_library.unsupported_format', 'Định dạng không hỗ trợ'),
          description: validation.error,
        });
      } else {
        toast({
          variant: "destructive",
          title: t('admin_library.error', 'Lỗi'),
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
          title: t('admin_library.image_optimized', '✅ Đã tối ưu ảnh'),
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
          title: t('admin_library.success', 'Thành công'),
          description: t('admin_library.analyzed_success', 'Đã phân tích ảnh và tạo prompt tự động'),
        });
      }
    } catch (error: any) {
      console.error('Image optimization or analysis error:', error);
      toast({
        variant: "destructive",
        title: t('admin_library.error', 'Lỗi'),
        description: t('admin_library.optimize_error', 'Không thể tối ưu hoặc phân tích ảnh'),
      });
    } finally {
      setIsAnalyzing(false);
      setIsOptimizing(false);
    }
  };

  const handleTruncatePrompt = async () => {
    if (formData.prompt.length <= 2500) {
      toast({
        title: t('admin_library.no_optimize', 'Không cần tối ưu'),
        description: t('admin_library.prompt_concise', 'Prompt đã đủ ngắn gọn'),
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
          title: t('admin_library.optimized', 'Đã tối ưu'),
          description: `${t('admin_library.optimized_desc', 'AI đã tối ưu từ {{from}} xuống {{to}} ký tự').replace('{{from}}', data.originalLength.toString()).replace('{{to}}', data.optimizedLength.toString())}`,
        });
      } else {
        toast({
          title: t('admin_library.no_optimize', 'Không cần tối ưu'),
          description: t('admin_library.prompt_concise', 'Prompt đã đủ ngắn gọn'),
        });
      }
    } catch (error: any) {
      console.error('Error optimizing prompt:', error);
      // Fallback to simple truncate
      const { truncated } = truncatePrompt(formData.prompt, 2500);
      setFormData(prev => ({ ...prev, prompt: truncated }));
      toast({
        title: t('admin_library.truncated', 'Đã rút gọn'),
        description: `${t('admin_library.truncated_desc', 'Đã rút gọn từ {{from}} xuống {{to}} ký tự').replace('{{from}}', formData.prompt.length.toString()).replace('{{to}}', truncated.length.toString())}`,
      });
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleSynthesizePrompt = async () => {
    if (!analyzedPrompt) {
      toast({
        variant: "destructive",
        title: t('admin_library.error', 'Lỗi'),
        description: t('admin_library.no_analyzed_prompt', 'Chưa có prompt phân tích. Vui lòng upload ảnh trước.'),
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
          title: t('admin_library.success', 'Thành công'),
          description: t('admin_library.synthesized_success', 'Đã tổng hợp prompt hoàn chỉnh'),
        });
      }
    } catch (error: any) {
      console.error('Error synthesizing prompt:', error);
      toast({
        variant: "destructive",
        title: t('admin_library.error', 'Lỗi'),
        description: error.message || t('admin_library.synthesize_error', 'Không thể tổng hợp prompt'),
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
        title: t('admin_library.error', 'Lỗi'),
        description: t('admin_library.select_image', 'Vui lòng chọn ảnh'),
      });
      return;
    }

    if (!formData.name || !formData.prompt) {
      toast({
        variant: "destructive",
        title: t('admin_library.error', 'Lỗi'),
        description: t('admin_library.fill_required', 'Vui lòng điền tên và prompt'),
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
        title: t('admin_library.success', 'Thành công'),
        description: t('admin_library.added_success', 'Đã thêm vào thư viện sáng tạo'),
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
        title: t('admin_library.error', 'Lỗi'),
        description: error.message || t('admin_library.upload_error', 'Không thể tải lên'),
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 text-foreground">
            {t('admin_library.title', 'Thêm Vào Thư Viện Sáng Tạo')}
          </h1>
          <p className="text-muted-foreground">
            {t('admin_library.subtitle', 'Upload ảnh và tạo prompt để thêm vào thư viện phong cách sáng tạo')}
          </p>
        </div>

        <Tabs defaultValue="styles" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="styles">
              {t('admin_library.add_styles_tab', 'Thêm Phong Cách')}
            </TabsTrigger>
            <TabsTrigger value="collections">
              {t('admin_library.collections_tab', 'Bộ Sưu Tập')}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="styles">
            <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5" />
                {t('admin_library.select_image', 'Chọn Ảnh')}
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
                    {t('admin_library.optimizing', '⏳ Đang tối ưu hóa ảnh...')}
                  </p>
                )}
                {!isOptimizing && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('admin_library.file_info', 'JPG, PNG, WEBP. Tối đa 10MB. Ảnh sẽ tự động tối ưu.')}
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
                  <Label>{t('admin_library.preview', 'Xem Trước')}</Label>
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
                <Label htmlFor="name">{t('admin_library.name', 'Tên Phong Cách')} *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder={t('admin_library.name_placeholder', 'Ví dụ: Anime Style, Watercolor Art...')}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">{t('admin_library.description', 'Mô Tả')}</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={t('admin_library.description_placeholder', 'Mô tả chi tiết về phong cách này...')}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="prompt">{t('admin_library.prompt', 'Prompt')} *</Label>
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
                            {t('admin_library.optimizing_button', 'Đang tối ưu...')}
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3 h-3 mr-1" />
                            {t('admin_library.optimize_ai', 'Tối ưu AI')}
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
                  placeholder={t('admin_library.prompt_placeholder', 'Prompt để tái tạo phong cách này...')}
                  rows={4}
                  required
                  className={formData.prompt.length > 2500 ? 'border-destructive' : ''}
                />
                {formData.prompt.length > 2500 && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {t('admin_library.prompt_too_long', 'Prompt quá dài! AI có thể từ chối xử lý. Nhấn "Tối ưu AI" để tự động rút ngắn với AI.')}
                  </p>
                )}
                {analyzedPrompt && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('admin_library.analyzed_hint', '💡 Đây là prompt đã phân tích từ ảnh. Thêm chỉ dẫn bên dưới để tối ưu hóa.')}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="promptInstructions">
                  {t('admin_library.instructions_label', 'Chỉ dẫn bổ sung (tùy chọn)')}
                </Label>
                <Textarea
                  id="promptInstructions"
                  value={formData.promptInstructions}
                  onChange={(e) => setFormData(prev => ({ ...prev, promptInstructions: e.target.value }))}
                  placeholder={t('admin_library.instructions_placeholder', 'Ví dụ: Tăng độ sáng, thêm hiệu ứng bokeh, nhấn mạnh màu xanh...')}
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
                        {t('admin_library.synthesizing', 'Đang tổng hợp...')}
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        {t('admin_library.synthesize_button', 'Tổng hợp Prompt với AI')}
                      </>
                    )}
                  </Button>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="tags">{t('admin_library.tags', 'Tags')}</Label>
                <Input
                  id="tags"
                  value={formData.tags}
                  onChange={(e) => setFormData(prev => ({ ...prev, tags: e.target.value }))}
                  placeholder={t('admin_library.tags_placeholder', 'anime, art, vibrant (phân cách bằng dấu phẩy)')}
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
                <Label htmlFor="category">{t('admin_library.category', 'Danh Mục')}</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t('admin_library.category_placeholder', 'Ví dụ: Art, Photography, Design...')} />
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
                {t('admin_library.uploading', 'Đang tải lên...')}
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                {t('admin_library.submit', 'Thêm Vào Thư Viện')}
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
