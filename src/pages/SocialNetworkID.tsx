import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Upload, Download, RefreshCw, X, Trash2, Image as ImageIcon } from "lucide-react";

type SocialPlatform = "youtube" | "whatsapp" | "telegram" | "linkedin" | "twitter" | "tiktok" | "facebook" | "instagram" | "zalo";
type ExportSize = "standard" | "a4" | "custom";

const PLATFORMS: { value: SocialPlatform; label: string; color: string; profileUrl: string }[] = [
  { value: "youtube", label: "YouTube", color: "bg-red-600", profileUrl: "https://youtube.com/@" },
  { value: "whatsapp", label: "WhatsApp", color: "bg-green-600", profileUrl: "https://wa.me/" },
  { value: "telegram", label: "Telegram", color: "bg-blue-500", profileUrl: "https://t.me/" },
  { value: "linkedin", label: "LinkedIn", color: "bg-blue-700", profileUrl: "https://linkedin.com/in/" },
  { value: "twitter", label: "X (Twitter)", color: "bg-gray-900", profileUrl: "https://twitter.com/" },
  { value: "tiktok", label: "TikTok", color: "bg-black", profileUrl: "https://tiktok.com/@" },
  { value: "facebook", label: "Facebook", color: "bg-blue-600", profileUrl: "https://facebook.com/" },
  { value: "instagram", label: "Instagram", color: "bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500", profileUrl: "https://instagram.com/" },
  { value: "zalo", label: "Zalo", color: "bg-blue-500", profileUrl: "https://zalo.me/" },
];

const SIZE_OPTIONS: { value: ExportSize; label: string; dimensions: string }[] = [
  { value: "standard", label: "Tiêu chuẩn", dimensions: "1050x600px (3.5\" x 2\")" },
  { value: "a4", label: "A4", dimensions: "2480x3508px (210mm x 297mm)" },
  { value: "custom", label: "Tùy chỉnh", dimensions: "Kích thước tùy chỉnh" },
];

interface SavedID {
  id: string;
  platform: string;
  full_name: string;
  username: string | null;
  title: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  bio: string | null;
  cta: string;
  export_size: string;
  photo_url: string;
  result_url: string;
  created_at: string;
}

export default function SocialNetworkID() {
  const { t } = useLanguage();
  const { user } = useAuth();
  
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform | null>(null);
  const [exportSize, setExportSize] = useState<ExportSize>("standard");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    title: "",
    phone: "",
    email: "",
    website: "",
    bio: "",
    cta: "follow" as "follow" | "subscribe" | "connect" | "message",
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultImage, setResultImage] = useState<string>("");
  const [savedIDs, setSavedIDs] = useState<SavedID[]>([]);
  const [isLoadingGallery, setIsLoadingGallery] = useState(true);

  useEffect(() => {
    if (user) {
      loadSavedIDs();
    }
  }, [user]);

  const loadSavedIDs = async () => {
    try {
      const { data, error } = await supabase
        .from('social_network_ids')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSavedIDs(data || []);
    } catch (error) {
      console.error('Error loading saved IDs:', error);
    } finally {
      setIsLoadingGallery(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleGenerate = async () => {
    if (!selectedPlatform) {
      toast.error(t('social_id.upload_required', 'Vui lòng chọn nền tảng'));
      return;
    }

    if (!photo) {
      toast.error(t('social_id.upload_required', 'Vui lòng tải ảnh lên'));
      return;
    }

    if (!formData.fullName.trim()) {
      toast.error(t('social_id.name_required', 'Vui lòng nhập họ tên'));
      return;
    }

    setIsGenerating(true);

    try {
      // Build the prompt based on platform and user data
      const platformStyles: Record<SocialPlatform, string> = {
        youtube: "YouTube-style ID card with red (#FF0000) and white theme, official YouTube logo, professional content creator card with Subscribe button, modern video platform branding",
        whatsapp: "WhatsApp-style ID card with green (#25D366) gradient background, official WhatsApp logo, modern messaging app profile card with Message button",
        telegram: "Telegram-style ID card with blue (#0088cc) gradient background, official Telegram paper plane logo, sleek messaging profile design with Message button",
        linkedin: "LinkedIn professional ID card with blue (#0A66C2) corporate theme, official LinkedIn logo, business networking card with Connect button, professional and corporate aesthetic",
        twitter: "X (Twitter) style ID card with black and white modern theme, official X logo, minimalist social media profile card with Follow button",
        tiktok: "TikTok-style ID card with black background and vibrant neon pink/cyan gradients, official TikTok musical note logo, trendy social media creator card with Follow button",
        facebook: "Facebook-style ID card with blue (#1877F2) theme, official Facebook logo, social networking profile design with Follow/Connect button",
        instagram: "Instagram-style ID card with vibrant gradient colors (purple #833AB4, pink #E1306C, orange #FD1D1D), official Instagram camera logo, creative social media card with Follow button",
        zalo: "Zalo-style ID card with blue (#0068FF) and white theme, official Zalo logo, Vietnamese messaging app design with Message/Connect button, modern clean aesthetic",
      };

      const ctaButtons: Record<string, string> = {
        follow: "Follow",
        subscribe: "Subscribe", 
        connect: "Connect",
        message: "Message"
      };

      const sizeSpecs: Record<ExportSize, string> = {
        standard: "1050x600 pixels (3.5 inch x 2 inch business card size)",
        a4: "2480x3508 pixels (A4 paper size, 210mm x 297mm)",
        custom: "1200x1200 pixels (square format)"
      };

      // Generate QR code URL
      const qrCodeURL = formData.username 
        ? PLATFORMS.find(p => p.value === selectedPlatform)!.profileUrl + formData.username
        : PLATFORMS.find(p => p.value === selectedPlatform)!.profileUrl + formData.fullName.replace(/\s+/g, '').toLowerCase();

      const prompt = `Create a high-quality, professional ${selectedPlatform.toUpperCase()} social network ID card with these CRITICAL specifications:

EXPORT SIZE & RESOLUTION:
- Exact dimensions: ${sizeSpecs[exportSize]}
- High resolution: 300 DPI for print quality
- Format: PNG with solid background

PLATFORM BRANDING:
- Platform: ${selectedPlatform.toUpperCase()}
- Visual Style: ${platformStyles[selectedPlatform]}
- Use authentic platform colors and official logo
- Include iconic platform visual elements and patterns

PERSONAL INFORMATION:
- Full Name: ${formData.fullName} (prominently displayed in large, bold text)
${formData.username ? `- Username/Handle: @${formData.username} (${['telegram', 'twitter', 'instagram', 'tiktok'].includes(selectedPlatform) ? 'REQUIRED - displayed prominently' : 'displayed clearly'})` : ''}
${formData.title ? `- Title/Role: ${formData.title} (professional description below name)` : ''}
${formData.phone ? `- Phone: ${formData.phone} (${selectedPlatform === 'whatsapp' ? 'PROMINENTLY for WhatsApp' : 'contact info with phone icon'})` : ''}
${formData.email ? `- Email: ${formData.email} (${selectedPlatform === 'linkedin' ? 'IMPORTANT for professional contact' : 'contact info with email icon'})` : ''}
${formData.website ? `- Website: ${formData.website} (displayed with globe icon)` : ''}
${formData.bio ? `- Bio: ${formData.bio} (brief description in smaller text)` : ''}

CRITICAL QR CODE REQUIREMENTS:
- QR Code URL: ${qrCodeURL}
- QR CODE MUST BE LARGE: Minimum 180x180 pixels (at least 15-20% of card width)
- Position: Bottom right corner or center bottom of the card
- Must be FULLY SCANNABLE with high contrast (black QR on white square background)
- Include "Quét để kết nối" or "Scan to Connect" text label below QR code
- The QR code MUST encode this exact URL: ${qrCodeURL}
- Add a white square padding/border (20px) around QR code for better scanning
- QR code should be PROMINENT and EASY to scan from phone camera at arm's length
- Use high error correction level (30% redundancy)

VISUAL ELEMENTS:
- Professional Photo: Large circular frame (140-180px diameter) with 4px platform color border
- Platform Logo: Official logo positioned prominently (top corner, 60x60px minimum)
- Barcode Element: Small decorative barcode at bottom edge (optional, 100x30px)
- Call-to-Action Button: Large "${ctaButtons[formData.cta]}" button in platform's brand color (minimum 140x45px)
- Icons: Modern line icons for contact info (20x20px phone, email, web icons)

DESIGN REQUIREMENTS:
- High resolution ${sizeSpecs[exportSize]}
- Professional business card format (landscape orientation for standard size)
- Clean, modern layout with proper visual hierarchy
- Balanced white space and organized grid layout
- Platform-authentic color scheme and sans-serif typography
- Rounded corners for modern look (12px radius)
- Subtle gradients matching platform style
- All text clearly legible (minimum 14pt for body text, 28pt for name)
- Professional, polished aesthetic suitable for business use

LAYOUT STRUCTURE:
- Left section: Large circular photo with decorative border
- Center section: Name, username, title, and contact details in organized hierarchy
- Right section: Platform logo and brand elements
- Bottom section: LARGE SCANNABLE QR CODE (prominent, 180x180px minimum) and optional decorative barcode
- CTA button positioned strategically for high visibility

QUALITY STANDARDS:
- Output must be exactly ${sizeSpecs[exportSize]} 
- 300 DPI print quality
- Sharp text and graphics
- Professional color accuracy
- Ready for print or digital use
- QR code MUST be large enough to scan easily

Create a realistic, high-quality ID card that captures the authentic essence of ${selectedPlatform} with a LARGE, EASILY SCANNABLE QR code (minimum 180x180px) that directs to: ${qrCodeURL}`;

      const { data, error } = await supabase.functions.invoke('generate-social-id', {
        body: {
          baseImage: photoPreview,
          prompt: prompt,
        }
      });

      if (error) throw error;

      if (data?.previewImage) {
        setResultImage(data.previewImage);
        
        // Save to database
        const { error: saveError } = await supabase
          .from('social_network_ids')
          .insert({
            user_id: user?.id,
            platform: selectedPlatform,
            full_name: formData.fullName,
            username: formData.username || null,
            title: formData.title || null,
            phone: formData.phone || null,
            email: formData.email || null,
            website: formData.website || null,
            bio: formData.bio || null,
            cta: formData.cta,
            export_size: exportSize,
            photo_url: photoPreview,
            result_url: data.previewImage,
          });

        if (saveError) {
          console.error('Error saving ID:', saveError);
        } else {
          toast.success(t('social_id.save_success', 'Đã lưu ID thành công!'));
          loadSavedIDs();
        }
        
        toast.success(t('social_id.success', 'ID đã được tạo thành công!'));
      } else {
        throw new Error('No preview image returned');
      }
    } catch (error) {
      console.error('Error generating ID:', error);
      toast.error(t('social_id.error', 'Có lỗi xảy ra. Vui lòng thử lại.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!resultImage) return;
    
    const link = document.createElement('a');
    link.href = resultImage;
    link.download = `${selectedPlatform}-id-${formData.fullName.replace(/\s+/g, '-').toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(t('social_id.download', 'Đã tải xuống'));
  };

  const handleClear = () => {
    setSelectedPlatform(null);
    setExportSize("standard");
    setPhoto(null);
    setPhotoPreview("");
    setFormData({
      fullName: "",
      username: "",
      title: "",
      phone: "",
      email: "",
      website: "",
      bio: "",
      cta: "follow",
    });
    setResultImage("");
  };

  const handleLoadSavedID = (savedID: SavedID) => {
    setSelectedPlatform(savedID.platform as SocialPlatform);
    setExportSize(savedID.export_size as ExportSize);
    setPhotoPreview(savedID.photo_url);
    setFormData({
      fullName: savedID.full_name,
      username: savedID.username || "",
      title: savedID.title || "",
      phone: savedID.phone || "",
      email: savedID.email || "",
      website: savedID.website || "",
      bio: savedID.bio || "",
      cta: savedID.cta as any,
    });
    setResultImage(savedID.result_url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSavedID = async (id: string) => {
    if (!confirm(t('social_id.delete_confirm', 'Bạn có chắc muốn xóa ID này?'))) {
      return;
    }

    try {
      const { error } = await supabase
        .from('social_network_ids')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast.success(t('social_id.delete', 'Đã xóa'));
      loadSavedIDs();
    } catch (error) {
      console.error('Error deleting ID:', error);
      toast.error(t('social_id.error', 'Có lỗi xảy ra'));
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <p className="text-center text-muted-foreground">
              {t('auth.login_required', 'Vui lòng đăng nhập để sử dụng tính năng này')}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-20 pb-12">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary via-purple-500 to-pink-500 bg-clip-text text-transparent">
            {t('social_id.title', 'Tạo ID Mạng Xã Hội')}
          </h1>
          <p className="text-muted-foreground">
            {t('social_id.subtitle', 'Thiết kế ID cá nhân đẹp mắt cho các nền tảng mạng xã hội')}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Left Panel - Input Form */}
          <div className="space-y-6">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div>
                  <Label>{t('social_id.select_platform', 'Chọn nền tảng')}</Label>
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {PLATFORMS.map((platform) => (
                      <button
                        key={platform.value}
                        onClick={() => setSelectedPlatform(platform.value)}
                        className={`p-3 rounded-lg border-2 transition-all ${
                          selectedPlatform === platform.value
                            ? 'border-primary scale-105'
                            : 'border-border hover:border-primary/50'
                        }`}
                      >
                        <div className={`w-full h-12 rounded flex items-center justify-center text-white font-semibold text-xs ${platform.color}`}>
                          {platform.label}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label>{t('social_id.export_size', 'Kích thước xuất')}</Label>
                  <select
                    value={exportSize}
                    onChange={(e) => setExportSize(e.target.value as ExportSize)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 mt-2"
                  >
                    {SIZE_OPTIONS.map((size) => (
                      <option key={size.value} value={size.value}>
                        {size.label} - {size.dimensions}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label htmlFor="photo">{t('social_id.upload_photo', 'Tải ảnh lên')}</Label>
                  <div className="mt-2">
                    {photoPreview ? (
                      <div className="relative w-32 h-32 mx-auto">
                        <img
                          src={photoPreview}
                          alt="Preview"
                          className="w-full h-full object-cover rounded-full border-4 border-primary"
                        />
                        <button
                          onClick={() => {
                            setPhoto(null);
                            setPhotoPreview("");
                          }}
                          className="absolute top-0 right-0 bg-destructive text-destructive-foreground rounded-full p-1"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label
                        htmlFor="photo"
                        className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary transition-colors"
                      >
                        <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                        <span className="text-sm text-muted-foreground">
                          {t('social_id.upload_photo', 'Tải ảnh lên')}
                        </span>
                      </label>
                    )}
                    <Input
                      id="photo"
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="fullName">{t('social_id.full_name', 'Họ và tên')} *</Label>
                  <Input
                    id="fullName"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Nguyễn Văn A"
                  />
                </div>

                <div>
                  <Label htmlFor="username">{t('social_id.username', 'Tên người dùng')}</Label>
                  <Input
                    id="username"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="@username"
                  />
                </div>

                <div>
                  <Label htmlFor="title">{t('social_id.title_role', 'Chức danh')}</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Content Creator"
                  />
                </div>

                <div>
                  <Label htmlFor="phone">{t('social_id.phone', 'Số điện thoại')}</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+84 123 456 789"
                  />
                </div>

                <div>
                  <Label htmlFor="email">{t('social_id.email', 'Email')}</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="email@example.com"
                  />
                </div>

                <div>
                  <Label htmlFor="website">
                    {t('social_id.website', 'Website')} <span className="text-muted-foreground text-xs">{t('social_id.optional', '(Tùy chọn)')}</span>
                  </Label>
                  <Input
                    id="website"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://example.com"
                  />
                </div>

                <div>
                  <Label htmlFor="bio">
                    {t('social_id.bio', 'Giới thiệu')} <span className="text-muted-foreground text-xs">{t('social_id.optional', '(Tùy chọn)')}</span>
                  </Label>
                  <Textarea
                    id="bio"
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    placeholder={t('social_id.bio', 'Giới thiệu ngắn về bạn')}
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="cta">{t('social_id.cta', 'Hành động')}</Label>
                  <select
                    id="cta"
                    value={formData.cta}
                    onChange={(e) => setFormData({ ...formData, cta: e.target.value as any })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="follow">{t('social_id.cta_follow', 'Follow')}</option>
                    <option value="subscribe">{t('social_id.cta_subscribe', 'Subscribe')}</option>
                    <option value="connect">{t('social_id.cta_connect', 'Connect')}</option>
                    <option value="message">{t('social_id.cta_message', 'Message')}</option>
                  </select>
                </div>

                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="w-full"
                  size="lg"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      {t('social_id.creating', 'Đang tạo ID...')}
                    </>
                  ) : (
                    t('social_id.create', 'Tạo ID')
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Right Panel - Result */}
          <div>
            <Card className="sticky top-24">
              <CardContent className="pt-6">
                {resultImage ? (
                  <div className="space-y-4">
                    <div className="relative rounded-lg overflow-hidden border border-border">
                      <img
                        src={resultImage}
                        alt="Generated ID"
                        className="w-full h-auto"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        onClick={handleDownload}
                        variant="default"
                        className="w-full"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        {t('social_id.download', 'Tải xuống')}
                      </Button>
                      <Button
                        onClick={handleGenerate}
                        variant="outline"
                        className="w-full"
                        disabled={isGenerating}
                      >
                        <RefreshCw className="w-4 h-4 mr-2" />
                        {t('social_id.regenerate', 'Tạo lại')}
                      </Button>
                      <Button
                        onClick={handleClear}
                        variant="outline"
                        className="w-full"
                      >
                        <X className="w-4 h-4 mr-2" />
                        {t('social_id.clear', 'Xóa')}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-96 text-muted-foreground">
                    <Upload className="w-16 h-16 mb-4 opacity-50" />
                    <p className="text-center">
                      {t('social_id.subtitle', 'Thiết kế ID cá nhân đẹp mắt cho các nền tảng mạng xã hội')}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
