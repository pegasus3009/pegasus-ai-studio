import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Download } from "lucide-react";
import QRCode from 'qrcode';
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { useQuery } from "@tanstack/react-query";
import { pipeline, env } from '@huggingface/transformers';

// Configure transformers.js
env.allowLocalModels = false;
env.useBrowserCache = true;

type SocialPlatform = "youtube" | "whatsapp" | "telegram" | "linkedin" | "twitter" | "tiktok" | "facebook" | "instagram" | "zalo";

const PLATFORMS: { value: SocialPlatform; label: string; color: string; profileUrl: string }[] = [
  { value: "youtube", label: "YouTube", color: "#FF0000", profileUrl: "https://youtube.com/@" },
  { value: "whatsapp", label: "WhatsApp", color: "#25D366", profileUrl: "https://wa.me/" },
  { value: "telegram", label: "Telegram", color: "#0088cc", profileUrl: "https://t.me/" },
  { value: "linkedin", label: "LinkedIn", color: "#0A66C2", profileUrl: "https://linkedin.com/in/" },
  { value: "twitter", label: "X", color: "#000000", profileUrl: "https://twitter.com/" },
  { value: "tiktok", label: "TikTok", color: "#000000", profileUrl: "https://tiktok.com/@" },
  { value: "facebook", label: "Facebook", color: "#1877F2", profileUrl: "https://facebook.com/" },
  { value: "instagram", label: "Instagram", color: "#E1306C", profileUrl: "https://instagram.com/" },
  { value: "zalo", label: "Zalo", color: "#0068FF", profileUrl: "https://zalo.me/" },
];

export default function SocialNetworkID() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform>("instagram");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [generatedImage, setGeneratedImage] = useState<string>("");
  const [faceBox, setFaceBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [isDetectingFace, setIsDetectingFace] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    title: "",
    phone: "",
    email: "",
    website: "",
    bio: "",
    cta: "Contact Me",
  });

  // Fetch available templates from database
  const { data: templates } = useQuery({
    queryKey: ["social-id-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("social_id_templates")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      
      if (error) throw error;
      return data;
    },
  });

  // Detect face when photo changes
  useEffect(() => {
    if (photoPreview) {
      detectFaceInPhoto(photoPreview);
    }
  }, [photoPreview]);

  // Only show preview when template is selected
  useEffect(() => {
    if (selectedTemplate && photoPreview) {
      renderPreview();
    }
  }, [selectedTemplate, photoPreview, formData, faceBox]);

  const detectFaceInPhoto = async (imageUrl: string) => {
    setIsDetectingFace(true);
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = imageUrl;
      
      await new Promise((resolve) => {
        img.onload = resolve;
      });

      // Use object detection model for face/person detection
      const detector = await pipeline(
        'object-detection',
        'Xenova/detr-resnet-50',
        { device: 'webgpu' }
      );

      const results = await detector(imageUrl, {
        threshold: 0.5,
        percentage: true,
      }) as any[];

      // Filter for person detections (approximation for faces)
      const personDetections = results.filter((r: any) => 
        r.label === 'person' && r.score > 0.6
      );

      if (personDetections.length > 0) {
        // Use the first detected person
        const detection = personDetections[0];
        const box = {
          x: detection.box.xmin * img.naturalWidth,
          y: detection.box.ymin * img.naturalHeight,
          width: (detection.box.xmax - detection.box.xmin) * img.naturalWidth,
          height: (detection.box.ymax - detection.box.ymin) * img.naturalHeight,
        };
        setFaceBox(box);
        toast.success("Đã phát hiện khuôn mặt trong ảnh");
      } else {
        setFaceBox(null);
        toast.info("Không phát hiện khuôn mặt, sử dụng center crop");
      }
    } catch (error) {
      console.error('Face detection error:', error);
      setFaceBox(null);
      toast.error("Không thể phát hiện khuôn mặt, sử dụng center crop");
    } finally {
      setIsDetectingFace(false);
    }
  };

  const renderPreview = () => {
    if (!canvasRef.current || !selectedTemplate) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Standard ID card size: 85.6mm x 53.98mm at 300 DPI = 1012 x 638 pixels
    const CARD_WIDTH = 1012;
    const CARD_HEIGHT = 638;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Set canvas to standard ID card size
      canvas.width = CARD_WIDTH;
      canvas.height = CARD_HEIGHT;
      
      // Draw template image to fit card size (crop if needed)
      const scale = Math.max(CARD_WIDTH / img.width, CARD_HEIGHT / img.height);
      const scaledWidth = img.width * scale;
      const scaledHeight = img.height * scale;
      const offsetX = (CARD_WIDTH - scaledWidth) / 2;
      const offsetY = (CARD_HEIGHT - scaledHeight) / 2;
      
      ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight);

      // Draw photo if available (face-centered crop if face detected)
      if (photoPreview && selectedTemplate.photo_position) {
        const photoImg = new Image();
        photoImg.crossOrigin = 'anonymous';
        photoImg.onload = () => {
          const pos = selectedTemplate.photo_position;
          
          let sourceWidth, sourceHeight, sourceX, sourceY;
          
          if (faceBox) {
            // Use face detection to crop
            const targetAspect = pos.width / pos.height;
            const faceAspect = faceBox.width / faceBox.height;
            
            // Expand the face box to include some margin
            const margin = 1.5; // 50% more area around face
            const expandedWidth = faceBox.width * margin;
            const expandedHeight = faceBox.height * margin;
            const expandedX = Math.max(0, faceBox.x - (expandedWidth - faceBox.width) / 2);
            const expandedY = Math.max(0, faceBox.y - (expandedHeight - faceBox.height) / 2);
            
            // Calculate crop based on target aspect ratio
            if (faceAspect > targetAspect) {
              // Face area is wider, fit height and crop width
              sourceHeight = Math.min(expandedHeight, photoImg.height - expandedY);
              sourceWidth = sourceHeight * targetAspect;
              sourceX = expandedX + (expandedWidth - sourceWidth) / 2;
              sourceY = expandedY;
            } else {
              // Face area is taller, fit width and crop height
              sourceWidth = Math.min(expandedWidth, photoImg.width - expandedX);
              sourceHeight = sourceWidth / targetAspect;
              sourceX = expandedX;
              sourceY = expandedY + (expandedHeight - sourceHeight) / 2;
            }
            
            // Ensure source coordinates are within image bounds
            sourceX = Math.max(0, Math.min(sourceX, photoImg.width - sourceWidth));
            sourceY = Math.max(0, Math.min(sourceY, photoImg.height - sourceHeight));
            sourceWidth = Math.min(sourceWidth, photoImg.width - sourceX);
            sourceHeight = Math.min(sourceHeight, photoImg.height - sourceY);
          } else {
            // Fallback to center crop
            const photoAspect = photoImg.width / photoImg.height;
            const targetAspect = pos.width / pos.height;
            
            if (photoAspect > targetAspect) {
              // Photo is wider, crop sides
              sourceHeight = photoImg.height;
              sourceWidth = sourceHeight * targetAspect;
              sourceX = (photoImg.width - sourceWidth) / 2;
              sourceY = 0;
            } else {
              // Photo is taller, crop top/bottom
              sourceWidth = photoImg.width;
              sourceHeight = sourceWidth / targetAspect;
              sourceX = 0;
              sourceY = Math.min(photoImg.height * 0.1, photoImg.height - sourceHeight);
            }
          }
          
          ctx.drawImage(
            photoImg,
            sourceX, sourceY, sourceWidth, sourceHeight,
            pos.x, pos.y, pos.width, pos.height
          );

          drawOverlays(ctx, CARD_WIDTH, CARD_HEIGHT);
        };
        photoImg.src = photoPreview;
      } else {
        drawOverlays(ctx, CARD_WIDTH, CARD_HEIGHT);
      }
    };
    img.src = selectedTemplate.template_image_url;
  };

  const drawOverlays = async (ctx: CanvasRenderingContext2D, canvasWidth: number, canvasHeight: number) => {
    // Draw QR code if position is configured
    if (selectedTemplate.qr_position) {
      const platform = PLATFORMS.find(p => p.value === selectedPlatform);
      let qrCodeURL = '';
      
      if (selectedPlatform === "whatsapp") {
        const cleanPhone = formData.phone.replace(/\D/g, '');
        qrCodeURL = `${platform?.profileUrl}${cleanPhone}`;
      } else {
        const username = formData.username || formData.fullName.toLowerCase().replace(/\s+/g, '');
        qrCodeURL = `${platform?.profileUrl}${username}`;
      }

      if (qrCodeURL) {
        try {
          const qrDataUrl = await QRCode.toDataURL(qrCodeURL, {
            width: 200,
            margin: 1,
            color: {
              dark: selectedTemplate.text_color || '#000000',
              light: '#ffffff00'
            }
          });
          
          const qrImg = new Image();
          qrImg.onload = () => {
            const qrPos = selectedTemplate.qr_position;
            const qrSize = 120; // Standard QR size
            ctx.drawImage(qrImg, qrPos.x, qrPos.y, qrSize, qrSize);
            
            // Draw text after QR
            drawTextFields(ctx);
          };
          qrImg.src = qrDataUrl;
        } catch (error) {
          console.error('QR code generation failed:', error);
          drawTextFields(ctx);
        }
      } else {
        drawTextFields(ctx);
      }
    } else {
      drawTextFields(ctx);
    }
  };

  const drawTextFields = (ctx: CanvasRenderingContext2D) => {
    if (!selectedTemplate.text_positions) return;
    
    const textPositions = selectedTemplate.text_positions as Record<string, { x: number; y: number; fontSize?: number; align?: string }>;
    const textColor = selectedTemplate.text_color || '#000000';
    
    // Map form data to text fields
    const textData: Record<string, string> = {
      fullName: formData.fullName,
      username: formData.username,
      title: formData.title,
      phone: formData.phone,
      email: formData.email,
      website: formData.website,
      bio: formData.bio,
    };

    ctx.fillStyle = textColor;
    
    // Draw each text field at configured position
    Object.entries(textPositions).forEach(([field, position]) => {
      const text = textData[field];
      if (!text) return;
      
      const fontSize = position.fontSize || 24;
      const align = position.align || 'left';
      
      ctx.font = `${fontSize}px Arial`;
      ctx.textAlign = align as CanvasTextAlign;
      ctx.fillText(text, position.x, position.y);
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    if (!selectedTemplate) {
      toast.error(t('socialId.templateRequired', 'Vui lòng chọn mẫu thẻ'));
      return;
    }

    if (!photoPreview) {
      toast.error(t('socialId.photoRequired', 'Vui lòng tải lên ảnh đại diện'));
      return;
    }

    if (!formData.fullName) {
      toast.error(t('socialId.nameRequired', 'Vui lòng nhập họ tên'));
      return;
    }

    if (selectedPlatform === "whatsapp" && !formData.phone) {
      toast.error(t('socialId.phoneRequired', 'Vui lòng nhập số điện thoại WhatsApp'));
      return;
    }

    if (selectedPlatform !== "whatsapp" && !formData.username) {
      toast.error(t('socialId.usernameRequired', 'Vui lòng nhập username'));
      return;
    }

    if (!user) {
      toast.error(t('socialId.loginRequired', 'Vui lòng đăng nhập để sử dụng tính năng này'));
      navigate('/auth');
      return;
    }

    setLoading(true);

    try {
      // Render canvas with all data
      await renderFinalCard();

      // Get QR code URL
      const platform = PLATFORMS.find(p => p.value === selectedPlatform);
      let qrCodeURL = '';
      if (selectedPlatform === "whatsapp") {
        const cleanPhone = formData.phone.replace(/\D/g, '');
        qrCodeURL = `${platform?.profileUrl}${cleanPhone}`;
      } else {
        const username = formData.username || formData.fullName.toLowerCase().replace(/\s+/g, '');
        qrCodeURL = `${platform?.profileUrl}${username}`;
      }

      const qrCodeDataUrl = await QRCode.toDataURL(qrCodeURL, { width: 200 });
      
      // Draw QR code on canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx && canvas) {
        const qrImg = new Image();
        qrImg.onload = async () => {
          const qrPos = selectedTemplate.qr_position;
          ctx.drawImage(qrImg, qrPos.x, qrPos.y, 150, 150);
          
          const finalImage = canvas.toDataURL('image/png');
          setGeneratedImage(finalImage);
          
          // Call AI to enhance the design
          await callAIEnhancement(finalImage, qrCodeURL);
        };
        qrImg.src = qrCodeDataUrl;
      }
    } catch (error: any) {
      console.error('Error generating:', error);
      toast.error(error.message || t('socialId.generateError', 'Lỗi khi tạo thẻ'));
    } finally {
      setLoading(false);
    }
  };

  const renderFinalCard = async () => {
    return new Promise<void>((resolve) => {
      if (!canvasRef.current || !selectedTemplate) {
        resolve();
        return;
      }

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve();
        return;
      }

      // Standard ID card size: 85.6mm x 53.98mm at 300 DPI = 1012 x 638 pixels
      const CARD_WIDTH = 1012;
      const CARD_HEIGHT = 638;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        // Set canvas to standard ID card size
        canvas.width = CARD_WIDTH;
        canvas.height = CARD_HEIGHT;
        
        // Draw template image to fit card size (crop if needed)
        const scale = Math.max(CARD_WIDTH / img.width, CARD_HEIGHT / img.height);
        const scaledWidth = img.width * scale;
        const scaledHeight = img.height * scale;
        const offsetX = (CARD_WIDTH - scaledWidth) / 2;
        const offsetY = (CARD_HEIGHT - scaledHeight) / 2;
        
        ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight);

        if (photoPreview && selectedTemplate.photo_position) {
          const photoImg = new Image();
          photoImg.crossOrigin = 'anonymous';
          photoImg.onload = () => {
            const pos = selectedTemplate.photo_position;
            
            let sourceWidth, sourceHeight, sourceX, sourceY;
            
            if (faceBox) {
              // Use face detection to crop
              const targetAspect = pos.width / pos.height;
              const faceAspect = faceBox.width / faceBox.height;
              
              // Expand the face box to include some margin
              const margin = 1.5; // 50% more area around face
              const expandedWidth = faceBox.width * margin;
              const expandedHeight = faceBox.height * margin;
              const expandedX = Math.max(0, faceBox.x - (expandedWidth - faceBox.width) / 2);
              const expandedY = Math.max(0, faceBox.y - (expandedHeight - faceBox.height) / 2);
              
              // Calculate crop based on target aspect ratio
              if (faceAspect > targetAspect) {
                // Face area is wider, fit height and crop width
                sourceHeight = Math.min(expandedHeight, photoImg.height - expandedY);
                sourceWidth = sourceHeight * targetAspect;
                sourceX = expandedX + (expandedWidth - sourceWidth) / 2;
                sourceY = expandedY;
              } else {
                // Face area is taller, fit width and crop height
                sourceWidth = Math.min(expandedWidth, photoImg.width - expandedX);
                sourceHeight = sourceWidth / targetAspect;
                sourceX = expandedX;
                sourceY = expandedY + (expandedHeight - sourceHeight) / 2;
              }
              
              // Ensure source coordinates are within image bounds
              sourceX = Math.max(0, Math.min(sourceX, photoImg.width - sourceWidth));
              sourceY = Math.max(0, Math.min(sourceY, photoImg.height - sourceHeight));
              sourceWidth = Math.min(sourceWidth, photoImg.width - sourceX);
              sourceHeight = Math.min(sourceHeight, photoImg.height - sourceY);
            } else {
              // Fallback to center crop
              const photoAspect = photoImg.width / photoImg.height;
              const targetAspect = pos.width / pos.height;
              
              if (photoAspect > targetAspect) {
                // Photo is wider, crop sides
                sourceHeight = photoImg.height;
                sourceWidth = sourceHeight * targetAspect;
                sourceX = (photoImg.width - sourceWidth) / 2;
                sourceY = 0;
              } else {
                // Photo is taller, crop top/bottom
                sourceWidth = photoImg.width;
                sourceHeight = sourceWidth / targetAspect;
                sourceX = 0;
                sourceY = Math.min(photoImg.height * 0.1, photoImg.height - sourceHeight);
              }
            }
            
            ctx.drawImage(
              photoImg,
              sourceX, sourceY, sourceWidth, sourceHeight,
              pos.x, pos.y, pos.width, pos.height
            );

            drawOverlays(ctx, canvas.width, canvas.height);
            resolve();
          };
          photoImg.src = photoPreview;
        } else {
          drawOverlays(ctx, canvas.width, canvas.height);
          resolve();
        }
      };
      img.src = selectedTemplate.template_image_url;
    });
  };

  const callAIEnhancement = async (baseImage: string, qrCodeURL: string) => {
    try {
      const platform = PLATFORMS.find(p => p.value === selectedPlatform);
      
      // Use AI analysis from template if available
      let prompt = '';
      if (selectedTemplate.ai_analysis && selectedTemplate.design_patterns) {
        prompt = `Create a professional ${platform?.label} social media ID card based on this design analysis:

**Background & Colors**: ${selectedTemplate.texture_description || 'Use platform brand colors'}
**Design Patterns**: ${selectedTemplate.design_patterns}
**Style**: ${selectedTemplate.ai_analysis.designStyle?.overall || 'Professional and modern'}

Recreate the background, textures, and decorative elements from the original template. The user photo and information are already overlaid on the base image, so focus on enhancing the background design with:
- Platform-specific brand colors and styling for ${platform?.label}
- Decorative patterns and watermarks matching the template
- High visual quality and professional appearance

Maintain the layout and composition while enhancing the visual design.`;
      } else {
        // Fallback prompt if no AI analysis
        prompt = `Create a professional ${platform?.label} social media ID card with decorative patterns matching the platform's brand colors. The design should include elegant ${platform?.label} themed background patterns, the platform logo watermarks, and maintain high visual quality. Overlay the user information and QR code on the design.`;
      }

      const { data, error } = await supabase.functions.invoke('generate-social-id', {
        body: {
          baseImage,
          prompt,
        }
      });

      if (error) throw error;

      if (data?.previewImage) {
        setGeneratedImage(data.previewImage);
        toast.success(t('socialId.generated', 'Đã tạo thẻ ID thành công!'));
      }
    } catch (error: any) {
      console.error('AI enhancement error:', error);
      toast.error(t('socialId.aiError', 'Không thể nâng cao thiết kế bằng AI'));
    }
  };

  const handleExport = async () => {
    if (!generatedImage) {
      toast.error(t('socialId.noImageToExport', 'Chưa có ảnh để xuất'));
      return;
    }

    try {
      // Export as PNG
      const link = document.createElement('a');
      link.href = generatedImage;
      link.download = `social-id-${selectedPlatform}-${Date.now()}.png`;
      link.click();
      
      toast.success(t('socialId.exported', 'Đã xuất thẻ thành công!'));
    } catch (error) {
      console.error('Export error:', error);
      toast.error(t('socialId.exportError', 'Lỗi khi xuất thẻ'));
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <PageBreadcrumb />
      <div className="container pt-24 pb-12">
        <div className="max-w-7xl mx-auto">
          {/* Template Selection */}
          <Card className="p-6 mb-6">
            <h2 className="text-2xl font-bold mb-4">
              {t('socialId.selectTemplate', 'Chọn Mẫu Thẻ')}
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {templates?.map((template) => (
                <div
                  key={template.id}
                  onClick={() => setSelectedTemplate(template)}
                  className={`cursor-pointer rounded-lg overflow-hidden border-2 transition-all ${
                    selectedTemplate?.id === template.id
                      ? 'border-primary shadow-lg scale-105'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  <img
                    src={template.template_image_url}
                    alt={template.name}
                    className="w-full h-32 object-cover"
                  />
                  <div className="p-2 bg-card">
                    <p className="text-sm font-medium text-center capitalize">{template.name}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Main Form and Preview */}
          <Card className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Form */}
              <div className="space-y-6">
                <div>
                  <Label>{t('socialId.platform', 'Nền tảng')}</Label>
                  <Select value={selectedPlatform} onValueChange={(value: SocialPlatform) => setSelectedPlatform(value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PLATFORMS.map(platform => (
                        <SelectItem key={platform.value} value={platform.value}>
                          {platform.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>{t('socialId.photo', 'Ảnh đại diện')}</Label>
                  <Input type="file" accept="image/*" onChange={handlePhotoUpload} />
                </div>

                <div>
                  <Label>{t('socialId.fullName', 'Họ tên')}</Label>
                  <Input
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder={t('socialId.fullNamePlaceholder', 'Nhập họ tên của bạn')}
                  />
                </div>

                {selectedPlatform === "whatsapp" ? (
                  <div>
                    <Label>{t('socialId.phone', 'Số điện thoại')}</Label>
                    <Input
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+84123456789"
                    />
                  </div>
                ) : (
                  <div>
                    <Label>{t('socialId.username', 'Username')}</Label>
                    <Input
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="@username"
                    />
                  </div>
                )}

                <div>
                  <Label>{t('socialId.title', 'Chức danh')}</Label>
                  <Input
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder={t('socialId.titlePlaceholder', 'VD: Content Creator')}
                  />
                </div>

                <div>
                  <Label>{t('socialId.bio', 'Tiểu sử')}</Label>
                  <Textarea
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    placeholder={t('socialId.bioPlaceholder', 'Viết vài dòng về bạn...')}
                  />
                </div>

                <Button
                  onClick={handleGenerate}
                  disabled={loading || !selectedTemplate}
                  className="w-full"
                  size="lg"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('socialId.generating', 'Đang tạo...')}
                    </>
                  ) : (
                    t('socialId.generate', 'Tạo Thẻ ID')
                  )}
                </Button>
              </div>

              {/* Preview */}
              <div className="space-y-4">
                <h3 className="text-xl font-semibold">
                  {t('socialId.preview', 'Xem trước')}
                </h3>
                <div className="border rounded-lg p-4 bg-muted/20">
                  {selectedTemplate ? (
                    <canvas
                      ref={canvasRef}
                      className="w-full h-auto rounded-lg"
                    />
                  ) : (
                    <div className="aspect-video flex items-center justify-center bg-muted rounded-lg">
                      <p className="text-muted-foreground">
                        {t('socialId.selectTemplateFirst', 'Chọn mẫu thẻ để xem trước')}
                      </p>
                    </div>
                  )}
                </div>

                {generatedImage && (
                  <div className="space-y-4">
                    <img src={generatedImage} alt="Generated" className="w-full rounded-lg" />
                    <Button onClick={handleExport} variant="outline" className="w-full">
                      <Download className="mr-2 h-4 w-4" />
                      {t('socialId.export', 'Xuất Thẻ')}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
