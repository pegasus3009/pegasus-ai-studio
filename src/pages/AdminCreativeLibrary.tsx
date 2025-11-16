import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Upload, Sparkles, Loader2, Image as ImageIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { saveBilingualTranslations } from "@/lib/translationUtils";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CollectionManagement } from "@/components/CollectionManagement";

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
    tags: "",
    category: "",
  });

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast({
          variant: "destructive",
          title: language === "vi" ? "Lỗi" : "Error",
          description: language === "vi" ? "Kích thước file tối đa 10MB" : "Maximum file size is 10MB",
        });
        return;
      }
      setSelectedImage(file);
      const previewUrl = URL.createObjectURL(file);
      setPreviewUrl(previewUrl);
      
      // Auto-analyze after image selection
      setIsAnalyzing(true);
      try {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        
        reader.onload = async () => {
          const base64Image = reader.result as string;

          const { data, error } = await supabase.functions.invoke("process-image", {
            body: { 
              imageUrl: base64Image,
              operation: 'analyze-style',
              language,
              additionalInstructions: '⚠️ GHI CHÚ QUAN TRỌNG: Lấy khuôn mặt và đặc điểm nhân vật từ IMAGE 1 (ảnh người dùng), áp dụng artistic style, lighting và composition từ IMAGE 2 (ảnh mẫu) một cách hài hòa và tự nhiên.'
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

            setFormData(prev => ({
              ...prev,
              name: suggestData?.name || data.name || prev.name,
              prompt: data.prompt,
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
          setIsAnalyzing(false);
        };

        reader.onerror = () => {
          throw new Error("Failed to read image");
        };
      } catch (error: any) {
        console.error("Error analyzing image:", error);
        toast({
          variant: "destructive",
          title: language === "vi" ? "Lỗi" : "Error",
          description: error.message || (language === "vi" 
            ? "Không thể phân tích ảnh" 
            : "Failed to analyze image"),
        });
        setIsAnalyzing(false);
      }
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
        tags: "",
        category: "",
      });
      setSelectedImage(null);
      setPreviewUrl("");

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
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="cursor-pointer"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "vi" 
                    ? "JPG, PNG, WEBP. Tối đa 10MB" 
                    : "JPG, PNG, WEBP. Max 10MB"}
                </p>
              </div>

              {previewUrl && (
                <div className="space-y-3">
                  <Label>{t.preview}</Label>
                  <div className="relative w-full h-64 rounded-lg overflow-hidden border">
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="w-full h-full object-contain bg-muted"
                    />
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
                <Label htmlFor="prompt">{t.prompt} *</Label>
                <Textarea
                  id="prompt"
                  value={formData.prompt}
                  onChange={(e) => setFormData(prev => ({ ...prev, prompt: e.target.value }))}
                  placeholder={t.promptPlaceholder}
                  rows={4}
                  required
                />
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
                <Input
                  id="category"
                  value={formData.category}
                  onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                  placeholder={t.categoryPlaceholder}
                />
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
