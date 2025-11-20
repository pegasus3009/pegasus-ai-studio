import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Upload, Download, RefreshCw, X } from "lucide-react";

type SocialPlatform = "youtube" | "whatsapp" | "telegram" | "linkedin" | "twitter" | "tiktok" | "facebook" | "instagram" | "zalo";

const PLATFORMS: { value: SocialPlatform; label: string; color: string }[] = [
  { value: "youtube", label: "YouTube", color: "bg-red-600" },
  { value: "whatsapp", label: "WhatsApp", color: "bg-green-600" },
  { value: "telegram", label: "Telegram", color: "bg-blue-500" },
  { value: "linkedin", label: "LinkedIn", color: "bg-blue-700" },
  { value: "twitter", label: "X (Twitter)", color: "bg-gray-900" },
  { value: "tiktok", label: "TikTok", color: "bg-black" },
  { value: "facebook", label: "Facebook", color: "bg-blue-600" },
  { value: "instagram", label: "Instagram", color: "bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500" },
  { value: "zalo", label: "Zalo", color: "bg-blue-500" },
];

export default function SocialNetworkID() {
  const { t } = useLanguage();
  const { user } = useAuth();
  
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform | null>(null);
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
    ageExperience: "",
    cta: "follow" as "follow" | "subscribe" | "connect" | "message",
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultImage, setResultImage] = useState<string>("");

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

      const prompt = `Create a high-quality, professional ${selectedPlatform.toUpperCase()} social network ID card with these specifications:

PLATFORM BRANDING:
- Platform: ${selectedPlatform.toUpperCase()}
- Visual Style: ${platformStyles[selectedPlatform]}
- Use authentic platform colors and official logo
- Include iconic platform visual elements and patterns

PERSONAL INFORMATION:
- Full Name: ${formData.fullName} (prominently displayed)
${formData.username ? `- Username/Handle: @${formData.username} (${['telegram', 'twitter', 'instagram', 'tiktok'].includes(selectedPlatform) ? 'REQUIRED - displayed prominently' : 'displayed clearly'})` : ''}
${formData.title ? `- Title/Role: ${formData.title} (professional description)` : ''}
${formData.phone ? `- Phone: ${formData.phone} (${selectedPlatform === 'whatsapp' ? 'PROMINENTLY for WhatsApp' : 'contact info'})` : ''}
${formData.email ? `- Email: ${formData.email} (${selectedPlatform === 'linkedin' ? 'IMPORTANT for professional contact' : 'contact info'})` : ''}
${formData.website ? `- Website: ${formData.website} (displayed as clickable link style)` : ''}
${formData.ageExperience ? `- Age/Experience: ${formData.ageExperience} (additional credential)` : ''}
${formData.bio ? `- Bio: ${formData.bio} (brief professional description)` : ''}

VISUAL ELEMENTS:
- Professional Photo: Place user's photo in a large, high-quality circular frame with platform color border (3-4px)
- QR Code: Include a realistic QR code in corner (labeled "Scan to Connect" or "Scan to Follow")
- Barcode Element: Add a small decorative barcode at bottom edge
- Call-to-Action Button: Large, prominent "${ctaButtons[formData.cta]}" button in platform's brand color
- Platform Logo: Official ${selectedPlatform} logo positioned prominently
- Icons: Use relevant icons for contact info (phone icon, email icon, web icon)

DESIGN REQUIREMENTS:
- High resolution, print-ready quality (300 DPI equivalent)
- Professional business card format (landscape orientation, 3.5" x 2" aspect ratio)
- Clean, modern layout with proper hierarchy
- Balanced white space and organized sections
- Platform-authentic color scheme and typography
- Rounded corners for modern look
- Subtle gradients or patterns matching platform style
- All text must be clearly legible
- Professional, polished aesthetic suitable for business use

LAYOUT STRUCTURE:
- Left side: Large circular photo with decorative border
- Right side: Name, username, title, and contact details
- Bottom section: QR code, barcode, and CTA button
- Platform logo positioned strategically for brand recognition

Create a realistic, high-quality ID card that captures the authentic essence of ${selectedPlatform} while maintaining professional standards.`;

      const { data, error } = await supabase.functions.invoke('generate-style-preview', {
        body: {
          baseImage: photoPreview,
          styleDescription: prompt,
        }
      });

      if (error) throw error;

      if (data?.previewImage) {
        setResultImage(data.previewImage);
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
      ageExperience: "",
      cta: "follow",
    });
    setResultImage("");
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
                  <Label htmlFor="website">{t('social_id.website', 'Website')}</Label>
                  <Input
                    id="website"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://example.com"
                  />
                </div>

                <div>
                  <Label htmlFor="bio">{t('social_id.bio', 'Giới thiệu')}</Label>
                  <Textarea
                    id="bio"
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    placeholder={t('social_id.bio', 'Giới thiệu ngắn về bạn')}
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="ageExperience">{t('social_id.age_experience', 'Tuổi/Kinh nghiệm')}</Label>
                  <Input
                    id="ageExperience"
                    value={formData.ageExperience}
                    onChange={(e) => setFormData({ ...formData, ageExperience: e.target.value })}
                    placeholder="30 years old / 5 years experience"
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
