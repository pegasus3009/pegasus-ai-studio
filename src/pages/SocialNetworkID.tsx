import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, Upload, Download, RefreshCw, X, Trash2, Image as ImageIcon, Palette, Type, Sparkles, Share2, Copy, Facebook, Twitter, Home } from "lucide-react";
import QRCode from 'qrcode';
import { useNavigate, Link } from "react-router-dom";
import jsPDF from 'jspdf';
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";

type CardType = "social" | "business" | "employee" | "membership";
type TemplateStyle = "modern" | "classic" | "minimal" | "luxury";
type SocialPlatform = "youtube" | "whatsapp" | "telegram" | "linkedin" | "twitter" | "tiktok" | "facebook" | "instagram" | "zalo";
type ExportSize = "standard" | "a4" | "custom";
type ExportFormat = "png" | "jpg" | "pdf" | "svg";

const CARD_TYPES = [
  { value: "social" as CardType, label: "Mạng xã hội", icon: "📱" },
  { value: "business" as CardType, label: "Danh thiếp", icon: "💼" },
  { value: "employee" as CardType, label: "Thẻ nhân viên", icon: "👔" },
  { value: "membership" as CardType, label: "Thẻ hội viên", icon: "🎫" },
];

const TEMPLATES: { value: TemplateStyle; label: string; description: string; colors: string[] }[] = [
  { value: "modern", label: "Hiện đại", description: "Thiết kế tươi mới với gradient", colors: ["#667eea", "#764ba2"] },
  { value: "classic", label: "Cổ điển", description: "Phong cách thanh lịch", colors: ["#1e3a8a", "#f8fafc"] },
  { value: "minimal", label: "Tối giản", description: "Đơn giản, sạch sẽ", colors: ["#000000", "#ffffff"] },
  { value: "luxury", label: "Sang trọng", description: "Cao cấp với vàng đen", colors: ["#d4af37", "#1a1a1a"] },
];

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

const FONTS = [
  { value: "Arial", label: "Arial" },
  { value: "Roboto", label: "Roboto" },
  { value: "Montserrat", label: "Montserrat" },
  { value: "Open Sans", label: "Open Sans" },
  { value: "Poppins", label: "Poppins" },
  { value: "Playfair Display", label: "Playfair Display" },
];

const SIZE_OPTIONS: { value: ExportSize; label: string }[] = [
  { value: "standard", label: "Tiêu chuẩn (1050x600px)" },
  { value: "a4", label: "A4 (2480x3508px)" },
  { value: "custom", label: "Tùy chỉnh" },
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
  share_token?: string | null;
  is_public?: boolean | null;
}

interface TemplatePreset {
  id: string;
  name: string;
  cardType: CardType;
  template: TemplateStyle;
  customization: {
    primaryColor: string;
    textColor: string;
    fontFamily: string;
    photoPosition: "left" | "right";
    photoSize: "small" | "medium" | "large";
    qrPosition: "bottom-right" | "bottom-left" | "top-right" | "top-left";
    photoBorder: boolean;
    photoShadow: boolean;
  };
  formData: {
    fullName: string;
    phone: string;
    email: string;
    company: string;
    jobTitle: string;
    address: string;
    website: string;
  };
  createdAt: string;
}

export default function SocialNetworkID() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [cardType, setCardType] = useState<CardType>("social");
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateStyle>("modern");
  const [selectedPlatform, setSelectedPlatform] = useState<SocialPlatform | null>(null);
  const [exportSize, setExportSize] = useState<ExportSize>("standard");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [logoUrl, setLogoUrl] = useState<string>("");
  
  const [customization, setCustomization] = useState({
    primaryColor: "#1877F2",
    textColor: "#000000",
    fontFamily: "Arial",
    photoPosition: "left" as "left" | "right",
    photoSize: "medium" as "small" | "medium" | "large",
    qrPosition: "bottom-right" as "bottom-right" | "bottom-left" | "top-right" | "top-left",
    photoBorder: true,
    photoShadow: true,
  });
  
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    username: "",
    bio: "",
    cta: "follow" as "follow" | "subscribe" | "connect" | "message",
    company: "",
    jobTitle: "",
    address: "",
    website: "",
    employeeId: "",
    department: "",
    position: "",
    validUntil: "",
    memberId: "",
    membershipLevel: "",
    joinDate: "",
    expiryDate: "",
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultImage, setResultImage] = useState<string>("");
  const [currentCardId, setCurrentCardId] = useState<string | null>(null);
  const [savedIDs, setSavedIDs] = useState<SavedID[]>([]);
  const [isLoadingGallery, setIsLoadingGallery] = useState(true);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("png");
  const [shareUrl, setShareUrl] = useState<string>("");
  
  const [templatePresets, setTemplatePresets] = useState<TemplatePreset[]>([]);
  const [presetDialogOpen, setPresetDialogOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState("");
  const [previewMode, setPreviewMode] = useState(false);
  const previewTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (user) loadSavedIDs();
    loadTemplatePresets();
  }, [user]);

  useEffect(() => {
    const template = TEMPLATES.find(t => t.value === selectedTemplate);
    if (template) {
      setCustomization(prev => ({
        ...prev,
        primaryColor: template.colors[0],
        textColor: selectedTemplate === "minimal" || selectedTemplate === "luxury" ? "#000000" : "#FFFFFF"
      }));
    }
  }, [selectedTemplate]);

  useEffect(() => {
    if (cardType === "social" && selectedPlatform && selectedTemplate === "modern") {
      const platform = PLATFORMS.find(p => p.value === selectedPlatform);
      if (platform) {
        setCustomization(prev => ({ ...prev, primaryColor: platform.color }));
      }
    }
  }, [selectedPlatform, cardType, selectedTemplate]);

  useEffect(() => {
    if (!selectedPlatform || !photoPreview || cardType !== "social") return;
    
    // Debounce the render to avoid too many updates
    if (previewTimeoutRef.current) {
      clearTimeout(previewTimeoutRef.current);
    }
    
    previewTimeoutRef.current = setTimeout(() => {
      if (formData.fullName.trim() && photo) {
        handleGenerate();
      }
    }, 300);
    
    return () => {
      if (previewTimeoutRef.current) {
        clearTimeout(previewTimeoutRef.current);
      }
    };
  }, [selectedPlatform, cardType, selectedTemplate, formData, customization, photoPreview, logoPreview, logoUrl]);

  useEffect(() => {
    if (shareUrl && shareDialogOpen) {
      const qrContainer = document.getElementById('share-qr');
      if (qrContainer) {
        qrContainer.innerHTML = '';
        QRCode.toCanvas(shareUrl, { width: 200, margin: 2 }, (err, canvas) => {
          if (!err && canvas) qrContainer.appendChild(canvas);
        });
      }
    }
  }, [shareUrl, shareDialogOpen]);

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

  const loadTemplatePresets = () => {
    try {
      const saved = localStorage.getItem('cardTemplatePresets');
      if (saved) {
        setTemplatePresets(JSON.parse(saved));
      }
    } catch (err) {
      console.error('Error loading presets:', err);
    }
  };

  const saveTemplatePreset = () => {
    if (!newPresetName.trim()) {
      toast.error('Nhập tên mẫu');
      return;
    }

    const preset: TemplatePreset = {
      id: Date.now().toString(),
      name: newPresetName.trim(),
      cardType,
      template: selectedTemplate,
      customization: { ...customization },
      formData: {
        fullName: formData.fullName,
        phone: formData.phone,
        email: formData.email,
        company: formData.company,
        jobTitle: formData.jobTitle,
        address: formData.address,
        website: formData.website,
      },
      createdAt: new Date().toISOString(),
    };

    const updatedPresets = [...templatePresets, preset];
    setTemplatePresets(updatedPresets);
    localStorage.setItem('cardTemplatePresets', JSON.stringify(updatedPresets));
    
    setNewPresetName("");
    setPresetDialogOpen(false);
    toast.success('Đã lưu mẫu!');
  };

  const loadTemplatePreset = (preset: TemplatePreset) => {
    setCardType(preset.cardType);
    setSelectedTemplate(preset.template);
    setCustomization(preset.customization);
    setFormData(prev => ({
      ...prev,
      fullName: preset.formData.fullName,
      phone: preset.formData.phone,
      email: preset.formData.email,
      company: preset.formData.company,
      jobTitle: preset.formData.jobTitle,
      address: preset.formData.address,
      website: preset.formData.website,
    }));
    toast.success(`Đã tải mẫu: ${preset.name}`);
  };

  const deleteTemplatePreset = (presetId: string) => {
    const updatedPresets = templatePresets.filter(p => p.id !== presetId);
    setTemplatePresets(updatedPresets);
    localStorage.setItem('cardTemplatePresets', JSON.stringify(updatedPresets));
    toast.success('Đã xóa mẫu');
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

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) {
      if (!user) toast.error('Vui lòng đăng nhập');
      return;
    }

    try {
      const reader = new FileReader();
      reader.onloadend = () => setLogoPreview(reader.result as string);
      reader.readAsDataURL(file);

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('card-logos')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('card-logos')
        .getPublicUrl(fileName);

      setLogoUrl(publicUrl);
      setLogo(file);
      toast.success('Đã tải logo lên!');
    } catch (error) {
      console.error(error);
      toast.error('Không thể tải logo lên');
    }
  };

  const getSizeDimensions = () => {
    switch (exportSize) {
      case 'standard': return { width: 1050, height: 600 };
      case 'a4': return { width: 2480, height: 3508 };
      case 'custom': return { width: 1200, height: 1200 };
    }
  };

  const getTemplatePrompt = () => {
    const prompts: Record<TemplateStyle, string> = {
      modern: "Modern gradient vibrant colors rounded corners",
      classic: "Classic navy white formal elegant",
      minimal: "Minimalist white space monochrome",
      luxury: "Luxury gold black sophisticated"
    };
    return prompts[selectedTemplate];
  };

  const getPlatformBackgroundDescription = (platform: SocialPlatform): string => {
    const descriptions: Record<SocialPlatform, string> = {
      youtube: "Red and dark burgundy gradient (#FF0000, #8B0000) with subtle video patterns, play button watermarks",
      whatsapp: "Vibrant green gradient (#25D366, #128C7E) with chat bubbles, phone icons",
      telegram: "Blue gradient (#0088cc, #0066aa) with paper plane icons, cloud symbols",
      linkedin: "Professional gray-blue gradient (#0A66C2, #004182) with network patterns, briefcase icons",
      twitter: "Black gradient (#000000, #14171A) with X logo patterns, bird silhouettes",
      tiktok: "Pink-purple gradient (#FF0050, #00F2EA) with music notes, sparkle effects",
      facebook: "Blue gradient (#1877F2, #0C5CBE) with like icons, thumbs up patterns",
      instagram: "Pink-purple-orange gradient (#E1306C, #C13584, #F56040) with camera icons, hearts",
      zalo: "Blue gradient (#0068FF, #0052CC) with Z logo, chat bubbles"
    };
    return descriptions[platform];
  };

  const getPlatformDecorations = (platform: SocialPlatform): string => {
    const decorations: Record<SocialPlatform, string> = {
      youtube: "- YouTube play button icons, subscribe button, video thumbnails\n- Red accent lines\n- Bold content creator typography",
      whatsapp: "- Chat bubble icons, phone icons, message checkmarks\n- Green connectivity symbols\n- Friendly communication design",
      telegram: "- Paper plane icons, cloud symbols, lock icons\n- Blue security indicators\n- Clean modern tech aesthetic",
      linkedin: "- Briefcase icons, network nodes, professional badges\n- Blue corporate accents\n- Professional business typography",
      twitter: "- X logo, bird silhouettes, hashtag symbols\n- Dynamic conversation lines\n- Bold social media aesthetic",
      tiktok: "- Music notes, sparkle effects, play symbols\n- Pink-purple glowing accents\n- Energetic creative typography",
      facebook: "- Thumbs up, like symbols, share patterns\n- Blue friend connection graphics\n- Friendly community design",
      instagram: "- Camera icons, heart symbols, story circles\n- Colorful gradient accents\n- Vibrant visual aesthetic",
      zalo: "- Z logo, chat icons, Vietnamese elements\n- Blue messaging symbols\n- Friendly localized design"
    };
    return decorations[platform];
  };

  const handleGenerate = async () => {
    if (cardType === "social" && !selectedPlatform) return toast.error('Chọn nền tảng');
    if (!photo) return toast.error('Tải ảnh lên');
    if (!formData.fullName.trim()) return toast.error('Nhập họ tên');
    if (cardType === "social" && selectedPlatform === "whatsapp" && !formData.phone) {
      return toast.error('Nhập số điện thoại cho WhatsApp');
    }
    if (cardType === "social" && selectedPlatform !== "whatsapp" && !formData.username) {
      return toast.error('Nhập username');
    }

    setIsGenerating(true);

    try {
      const dimensions = getSizeDimensions();
      let qrCodeURL = "";
      
      if (cardType === "social") {
        const platform = PLATFORMS.find(p => p.value === selectedPlatform)!;
        // For WhatsApp use phone, for others use username
        if (selectedPlatform === "whatsapp") {
          qrCodeURL = formData.phone ? `${platform.profileUrl}${formData.phone.replace(/\D/g, '')}` : platform.profileUrl;
        } else {
          qrCodeURL = formData.username 
            ? platform.profileUrl + formData.username.replace('@', '')
            : platform.profileUrl + formData.fullName.replace(/\s+/g, '').toLowerCase();
        }
      } else if (cardType === "business") {
        qrCodeURL = formData.website || `tel:${formData.phone}`;
      } else if (cardType === "employee") {
        qrCodeURL = `employee:${formData.employeeId}`;
      } else {
        qrCodeURL = `member:${formData.memberId}`;
      }

      const qrCodeDataUrl = await QRCode.toDataURL(qrCodeURL, {
        width: 300,
        margin: 1,
        errorCorrectionLevel: 'H',
        color: { dark: '#000000', light: '#FFFFFF' }
      });

      const canvas = canvasRef.current;
      if (!canvas) throw new Error('No canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No context');

      canvas.width = dimensions.width;
      canvas.height = dimensions.height;

      // Draw gradient background
      const gradient = ctx.createLinearGradient(0, 0, dimensions.width, dimensions.height);
      // Only apply template for non-social card types
      const template = cardType !== "social" ? TEMPLATES.find(t => t.value === selectedTemplate) : null;
      if (template) {
        gradient.addColorStop(0, template.colors[0]);
        gradient.addColorStop(1, template.colors[1]);
      } else {
        gradient.addColorStop(0, customization.primaryColor);
        gradient.addColorStop(1, customization.primaryColor);
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, dimensions.width, dimensions.height);

      // Draw user photo in circular frame
      const photoImg = new Image();
      photoImg.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        photoImg.onload = () => resolve();
        photoImg.onerror = reject;
        photoImg.src = photoPreview;
      });

      const sf = dimensions.width / 1050;
      const photoSizeMap = { small: 150, medium: 200, large: 250 };
      const photoSize = photoSizeMap[customization.photoSize] * sf;
      const photoX = customization.photoPosition === "left" ? 80 * sf : dimensions.width - photoSize - 80 * sf;
      const photoY = dimensions.height / 2 - photoSize / 2;

      // Draw shadow if enabled
      if (customization.photoShadow) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        ctx.shadowBlur = 20;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 10;
      }

      // Draw white circle background for photo
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(photoX + photoSize / 2, photoY + photoSize / 2, photoSize / 2 + 10, 0, Math.PI * 2);
      ctx.fill();

      // Reset shadow
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // Draw border if enabled
      if (customization.photoBorder) {
        ctx.strokeStyle = customization.primaryColor;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(photoX + photoSize / 2, photoY + photoSize / 2, photoSize / 2 + 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Clip to circle and draw photo with proper aspect ratio (crop to fit)
      ctx.save();
      ctx.beginPath();
      ctx.arc(photoX + photoSize / 2, photoY + photoSize / 2, photoSize / 2, 0, Math.PI * 2);
      ctx.clip();
      
      // Calculate dimensions to cover the circle without stretching
      const imgAspect = photoImg.width / photoImg.height;
      const circleAspect = 1; // circle is 1:1
      let drawWidth = photoSize;
      let drawHeight = photoSize;
      let drawX = photoX;
      let drawY = photoY;
      
      if (imgAspect > circleAspect) {
        // Image is wider - fit height and crop width
        drawWidth = photoSize * imgAspect;
        drawX = photoX - (drawWidth - photoSize) / 2;
      } else {
        // Image is taller - fit width and crop height
        drawHeight = photoSize / imgAspect;
        drawY = photoY - (drawHeight - photoSize) / 2;
      }
      
      ctx.drawImage(photoImg, drawX, drawY, drawWidth, drawHeight);
      ctx.restore();

      if (logoUrl || logoPreview) {
        const logoImg = new Image();
        logoImg.crossOrigin = 'anonymous';
        await new Promise<void>((resolve) => {
          logoImg.onload = () => resolve();
          logoImg.onerror = () => resolve();
          logoImg.src = logoUrl || logoPreview;
        });
        const ls = Math.min(80 * sf, 100);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(dimensions.width - ls - 40 * sf, 30 * sf - 10, ls + 20, ls + 20);
        ctx.drawImage(logoImg, dimensions.width - ls - 30 * sf, 30 * sf, ls, ls);
      }

      ctx.fillStyle = customization.textColor;
      ctx.textAlign = 'left';
      let yPos = dimensions.height * 0.35;
      // Text on opposite side of photo
      const lm = customization.photoPosition === "left" ? dimensions.width * 0.4 : 80 * sf;
      const lh = 40 * sf;

      ctx.font = `bold ${Math.floor(36 * sf)}px ${customization.fontFamily}`;
      ctx.fillText(formData.fullName, lm, yPos);
      yPos += lh;

      if (formData.username && cardType === "social") {
        ctx.font = `${Math.floor(24 * sf)}px ${customization.fontFamily}`;
        ctx.fillStyle = customization.textColor + "AA";
        ctx.fillText(`@${formData.username}`, lm, yPos);
        yPos += lh * 0.9;
        ctx.fillStyle = customization.textColor;
      }

      if (formData.bio && cardType === "social") {
        ctx.font = `${Math.floor(18 * sf)}px ${customization.fontFamily}`;
        ctx.fillStyle = customization.textColor + "CC";
        const maxW = dimensions.width * 0.5;
        const words = formData.bio.split(' ');
        let line = '';
        for (const word of words) {
          const test = line + word + ' ';
          if (ctx.measureText(test).width > maxW && line) {
            ctx.fillText(line.trim(), lm, yPos);
            line = word + ' ';
            yPos += lh * 0.7;
          } else {
            line = test;
          }
        }
        if (line.trim()) ctx.fillText(line.trim(), lm, yPos);
        yPos += lh * 0.7;
        ctx.fillStyle = customization.textColor;
      }

      ctx.font = `${Math.floor(16 * sf)}px ${customization.fontFamily}`;
      if (formData.phone) {
        ctx.fillText(`📱 ${formData.phone}`, lm, yPos);
        yPos += lh * 0.8;
      }
      if (formData.email) ctx.fillText(`✉️ ${formData.email}`, lm, yPos);

      const qrImg = new Image();
      await new Promise<void>((resolve, reject) => {
        qrImg.onload = () => resolve();
        qrImg.onerror = reject;
        qrImg.src = qrCodeDataUrl;
      });

      const qs = Math.min(dimensions.width * 0.18, 250 * sf);
      let qx, qy;
      const padding = 40 * sf;
      
      switch (customization.qrPosition) {
        case "bottom-right":
          qx = dimensions.width - qs - padding;
          qy = dimensions.height - qs - padding;
          break;
        case "bottom-left":
          qx = padding;
          qy = dimensions.height - qs - padding;
          break;
        case "top-right":
          qx = dimensions.width - qs - padding;
          qy = padding;
          break;
        case "top-left":
          qx = padding;
          qy = padding;
          break;
      }
      
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(qx - 10, qy - 10, qs + 20, qs + 20);
      ctx.drawImage(qrImg, qx, qy, qs, qs);

      let finalImage = canvas.toDataURL('image/png', 1.0);
      
      // For social cards, enhance with AI-generated platform-specific design
      if (cardType === "social" && selectedPlatform) {
        try {
          const platform = PLATFORMS.find(p => p.value === selectedPlatform)!;
          const { data: aiData, error: aiError } = await supabase.functions.invoke('generate-social-id', {
            body: {
              baseImage: finalImage,
              prompt: `Transform this ID card into a professional ${platform.label} social network card with these specifications:

PLATFORM DESIGN:
- Platform: ${platform.label}
- ${getPlatformBackgroundDescription(selectedPlatform)}
- Include ${platform.label} logo/branding prominently
- Platform color: ${platform.color}

DECORATIVE ELEMENTS:
${getPlatformDecorations(selectedPlatform)}

LAYOUT REQUIREMENTS:
- Keep the user photo in its circular frame exactly as shown
- Keep the user name, bio, and QR code in their current positions
- Add platform-specific decorative patterns around the content
- Make the background vibrant with platform colors and patterns
- Ensure all text remains clearly readable

Create a modern, eye-catching design that's instantly recognizable as a ${platform.label} ID card.
Output a complete, high-quality, ready-to-use design at ${dimensions.width}x${dimensions.height}px.`
            }
          });

          if (aiError) {
            console.error('AI generation error:', aiError);
            toast.error('Không thể tạo hiệu ứng nền tảng, sử dụng thiết kế cơ bản');
          } else if (aiData?.previewImage) {
            finalImage = aiData.previewImage;
          }
        } catch (aiErr) {
          console.error('AI generation failed:', aiErr);
          toast.error('Lỗi khi tạo hiệu ứng, sử dụng thiết kế cơ bản');
        }
      }

      setResultImage(finalImage);
        
      const { data: saved, error: saveError } = await supabase
        .from('social_network_ids')
        .insert({
          user_id: user?.id,
          platform: cardType === "social" ? selectedPlatform : cardType,
          full_name: formData.fullName,
          username: formData.username || null,
          title: formData.jobTitle || formData.position || null,
          phone: formData.phone || null,
          email: formData.email || null,
          website: formData.website || null,
          bio: formData.bio || null,
          cta: formData.cta,
          export_size: exportSize,
          photo_url: photoPreview,
          result_url: finalImage,
        })
        .select()
        .single();

      if (!saveError && saved) {
        setCurrentCardId(saved.id);
        await loadSavedIDs();
      }
        
      toast.success('Đã tạo thẻ thành công!');
    } catch (error) {
      console.error(error);
      toast.error('Có lỗi xảy ra');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShare = async (cardId: string) => {
    try {
      const card = savedIDs.find(c => c.id === cardId);
      let token = card?.share_token;

      if (!token || !card?.is_public) {
        const { data: tokenData } = await supabase.rpc('generate_share_token');
        token = tokenData;

        const { error } = await supabase
          .from('social_network_ids')
          .update({ share_token: token, is_public: true, shared_at: new Date().toISOString() })
          .eq('id', cardId);

        if (error) throw error;
        await loadSavedIDs();
      }

      setShareUrl(`${window.location.origin}/share/${token}`);
      setShareDialogOpen(true);
    } catch (error) {
      console.error(error);
      toast.error('Không thể tạo link chia sẻ');
    }
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(shareUrl);
    toast.success('Đã sao chép link!');
  };

  const shareToSocial = (platform: 'facebook' | 'twitter') => {
    const urls = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
      twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent('Xem thẻ của tôi!')}&url=${encodeURIComponent(shareUrl)}`
    };
    window.open(urls[platform], '_blank', 'width=600,height=400');
  };

  const exportAsPNG = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${filename}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportAsJPG = (dataUrl: string, filename: string) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        
        const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.95);
        const link = document.createElement('a');
        link.href = jpgDataUrl;
        link.download = `${filename}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    };
    
    img.src = dataUrl;
  };

  const exportAsPDF = (dataUrl: string, filename: string) => {
    const img = new Image();
    
    img.onload = () => {
      const pdf = new jsPDF({
        orientation: img.width > img.height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [img.width, img.height]
      });
      
      pdf.addImage(dataUrl, 'PNG', 0, 0, img.width, img.height);
      pdf.save(`${filename}.pdf`);
    };
    
    img.src = dataUrl;
  };

  const exportAsSVG = async (filename: string) => {
    if (!canvasRef.current || !photoPreview) return;
    
    const dimensions = getSizeDimensions();
    const { primaryColor, textColor, fontFamily } = customization;
    
    let qrCodeURL = "";
    if (cardType === "social" && selectedPlatform) {
      const platform = PLATFORMS.find(p => p.value === selectedPlatform);
      const profileURL = platform ? `${platform.profileUrl}${formData.username || formData.fullName}` : "";
      qrCodeURL = await QRCode.toDataURL(profileURL, { width: 512, margin: 2 });
    }
    
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" 
           width="${dimensions.width}" height="${dimensions.height}" viewBox="0 0 ${dimensions.width} ${dimensions.height}">
        <defs>
          <linearGradient id="bg-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${primaryColor};stop-opacity:1" />
            <stop offset="100%" style="stop-color:${primaryColor};stop-opacity:0.8" />
          </linearGradient>
        </defs>
        
        <rect width="100%" height="100%" fill="url(#bg-gradient)"/>
        
        <image href="${photoPreview}" x="${dimensions.width * 0.05}" y="${dimensions.height * 0.15}" 
               width="${dimensions.width * 0.25}" height="${dimensions.width * 0.25}" 
               clip-path="circle(${dimensions.width * 0.125}px at ${dimensions.width * 0.125}px ${dimensions.width * 0.125}px)"/>
        
        ${logoPreview ? `<image href="${logoPreview}" x="${dimensions.width * 0.05}" y="${dimensions.height * 0.05}" width="${dimensions.width * 0.15}" height="${dimensions.width * 0.15}" opacity="0.9"/>` : ''}
        
        <text x="${dimensions.width * 0.4}" y="${dimensions.height * 0.3}" 
              font-family="${fontFamily}" font-size="${dimensions.width * 0.04}" 
              font-weight="bold" fill="${textColor}">${formData.fullName}</text>
        
        ${formData.jobTitle ? `<text x="${dimensions.width * 0.4}" y="${dimensions.height * 0.4}" font-family="${fontFamily}" font-size="${dimensions.width * 0.025}" fill="${textColor}">${formData.jobTitle}</text>` : ''}
        
        ${qrCodeURL ? `<image href="${qrCodeURL}" x="${dimensions.width * 0.75}" y="${dimensions.height * 0.65}" width="${dimensions.width * 0.18}" height="${dimensions.width * 0.18}"/>` : ''}
      </svg>
    `;
    
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownload = async () => {
    if (!resultImage) return;
    
    const filename = `${cardType}-card-${Date.now()}`;
    
    try {
      switch (exportFormat) {
        case 'png':
          exportAsPNG(resultImage, filename);
          break;
        case 'jpg':
          exportAsJPG(resultImage, filename);
          break;
        case 'pdf':
          exportAsPDF(resultImage, filename);
          break;
        case 'svg':
          await exportAsSVG(filename);
          break;
      }
      toast.success(`Đã tải xuống định dạng ${exportFormat.toUpperCase()}!`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Lỗi khi xuất file');
    }
  };

  const handleLoadID = (savedID: SavedID) => {
    setPhotoPreview(savedID.photo_url);
    setFormData(prev => ({
      ...prev,
      fullName: savedID.full_name,
      username: savedID.username || "",
      phone: savedID.phone || "",
      email: savedID.email || "",
      website: savedID.website || "",
      bio: savedID.bio || "",
      cta: savedID.cta as any,
    }));
    setResultImage(savedID.result_url);
    setCurrentCardId(savedID.id);
    toast.success('Đã tải thẻ!');
  };

  const handleDeleteID = async (id: string) => {
    try {
      const { error } = await supabase.from('social_network_ids').delete().eq('id', id);
      if (error) throw error;
      toast.success('Đã xóa!');
      loadSavedIDs();
    } catch (error) {
      toast.error('Không thể xóa');
    }
  };

  const handleReset = () => {
    setSelectedPlatform(null);
    setPhoto(null);
    setPhotoPreview("");
    setLogo(null);
    setLogoPreview("");
    setLogoUrl("");
    setCurrentCardId(null);
    setFormData({
      fullName: "", phone: "", email: "", username: "", bio: "", cta: "follow",
      company: "", jobTitle: "", address: "", website: "", employeeId: "", department: "",
      position: "", validUntil: "", memberId: "", membershipLevel: "", joinDate: "", expiryDate: "",
    });
    setResultImage("");
    toast.success('Đã đặt lại!');
  };

  return (
    <>
      <Header />
      <PageBreadcrumb />
      <div className="min-h-screen bg-gradient-to-br from-background to-primary/5 pt-24 pb-12 px-4">
        <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
            Tạo Thẻ ID Chuyên Nghiệp
          </h1>
          <p className="text-muted-foreground">Template đẹp, tùy chỉnh logo, chia sẻ công khai</p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          <Card className="shadow-xl">
            <CardContent className="p-6 space-y-6">
              <Tabs value={cardType} onValueChange={(v) => setCardType(v as CardType)}>
                <TabsList className="grid grid-cols-4 w-full">
                  {CARD_TYPES.map(type => (
                    <TabsTrigger key={type.value} value={type.value} className="text-xs">
                      {type.icon} {type.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>

              <div>
                <Label className="flex items-center gap-2 mb-3"><Sparkles className="w-5 h-5" />Template</Label>
                {cardType !== "social" ? (
                  <div className="grid grid-cols-2 gap-3">
                    {TEMPLATES.map((tmpl) => (
                      <button
                        key={tmpl.value}
                        onClick={() => setSelectedTemplate(tmpl.value)}
                        className={`p-3 rounded-lg border-2 transition ${selectedTemplate === tmpl.value ? 'border-primary shadow-lg' : 'border-border hover:border-primary/50'}`}
                      >
                        <div style={{ background: `linear-gradient(135deg, ${tmpl.colors[0]}, ${tmpl.colors[1]})`, height: '60px' }} className="w-full rounded mb-2" />
                        <p className="font-semibold text-sm">{tmpl.label}</p>
                        <p className="text-xs text-muted-foreground">{tmpl.description}</p>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground bg-accent p-3 rounded-lg">Template không áp dụng cho thẻ mạng xã hội. Màu sắc sẽ tự động theo nền tảng được chọn.</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <Label className="flex items-center gap-2"><Type className="w-5 h-5" />Mẫu đã lưu</Label>
                  <Button size="sm" variant="outline" onClick={() => setPresetDialogOpen(true)}>
                    + Lưu mẫu hiện tại
                  </Button>
                </div>
                {templatePresets.length > 0 ? (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {templatePresets.map((preset) => (
                      <div key={preset.id} className="flex items-center gap-2 p-2 border rounded-lg hover:bg-accent">
                        <button 
                          onClick={() => loadTemplatePreset(preset)}
                          className="flex-1 text-left text-sm font-medium"
                        >
                          {preset.name}
                        </button>
                        <button onClick={() => deleteTemplatePreset(preset.id)} className="text-destructive hover:bg-destructive/10 p-1 rounded">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-4">Chưa có mẫu nào được lưu</p>
                )}
              </div>

              {cardType === "social" && (
                <div>
                  <Label className="mb-3 block">Nền tảng *</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {PLATFORMS.map((p) => (
                      <button
                        key={p.value}
                        onClick={() => setSelectedPlatform(p.value)}
                        className={`p-2 rounded border-2 transition ${selectedPlatform === p.value ? 'border-primary shadow' : 'border-border hover:border-primary/50'}`}
                      >
                        <div style={{ backgroundColor: p.color }} className="h-10 rounded flex items-center justify-center text-white font-bold">{p.label[0]}</div>
                        <p className="text-xs mt-1 text-center">{p.label}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <Label>Ảnh *</Label>
                {photoPreview ? (
                  <div className="relative w-32 h-32 mx-auto mt-2">
                    <img src={photoPreview} alt="Preview" className="w-full h-full object-cover rounded-full border-4 border-primary" />
                    <button onClick={() => { setPhoto(null); setPhotoPreview(""); }} className="absolute top-0 right-0 bg-destructive text-destructive-foreground rounded-full p-1"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <label htmlFor="photo" className="flex flex-col items-center justify-center h-32 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary mt-2">
                    <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                    <span className="text-sm text-muted-foreground">Tải ảnh</span>
                  </label>
                )}
                <Input id="photo" type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </div>

              <div>
                <Label>Logo (Tùy chọn)</Label>
                {logoPreview || logoUrl ? (
                  <div className="relative w-24 h-24 mx-auto mt-2">
                    <img src={logoPreview || logoUrl} alt="Logo" className="w-full h-full object-contain border-2 rounded p-2 bg-white" />
                    <button onClick={() => { setLogo(null); setLogoPreview(""); setLogoUrl(""); }} className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1"><X className="w-4 h-4" /></button>
                  </div>
                ) : (
                  <label htmlFor="logo" className="flex flex-col items-center justify-center h-24 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary mt-2">
                    <Upload className="w-6 h-6 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Tải logo</span>
                  </label>
                )}
                <Input id="logo" type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </div>

              <Input placeholder="Họ tên *" value={formData.fullName} onChange={(e) => setFormData({ ...formData, fullName: e.target.value })} />

              {cardType === "social" && (
                <>
                  {selectedPlatform === "whatsapp" ? (
                    <Input 
                      placeholder="Số điện thoại (VD: +84901234567) *" 
                      value={formData.phone} 
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })} 
                    />
                  ) : (
                    <Input 
                      placeholder="@username *" 
                      value={formData.username} 
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })} 
                    />
                  )}
                  <Textarea placeholder="Giới thiệu..." value={formData.bio} onChange={(e) => setFormData({ ...formData, bio: e.target.value })} rows={2} />
                  {selectedPlatform !== "whatsapp" && (
                    <Input placeholder="Số điện thoại" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                  )}
                  <Input placeholder="Email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                </>
              )}

              {cardType === "business" && (
                <>
                  <Input placeholder="Chức danh" value={formData.jobTitle} onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })} />
                  <Input placeholder="Công ty" value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} />
                  <Input placeholder="Số điện thoại" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
                  <Input placeholder="Email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                  <Input placeholder="Website" value={formData.website} onChange={(e) => setFormData({ ...formData, website: e.target.value })} />
                  <Input placeholder="Địa chỉ" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
                </>
              )}

              {cardType === "employee" && (
                <>
                  <Input placeholder="Mã NV *" value={formData.employeeId} onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })} />
                  <Input placeholder="Chức vụ" value={formData.position} onChange={(e) => setFormData({ ...formData, position: e.target.value })} />
                  <Input placeholder="Phòng ban" value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })} />
                  <Input type="date" placeholder="Hiệu lực đến" value={formData.validUntil} onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })} />
                </>
              )}

              {cardType === "membership" && (
                <>
                  <Input placeholder="Mã TV *" value={formData.memberId} onChange={(e) => setFormData({ ...formData, memberId: e.target.value })} />
              <select 
                value={formData.membershipLevel} 
                onChange={(e) => setFormData({ ...formData, membershipLevel: e.target.value })} 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm relative z-50 cursor-pointer hover:border-primary focus:ring-2 focus:ring-primary"
              >
                <option value="" className="bg-background text-foreground py-2">Hạng</option>
                <option className="bg-background text-foreground py-2">Đồng</option>
                <option className="bg-background text-foreground py-2">Bạc</option>
                <option className="bg-background text-foreground py-2">Vàng</option>
                <option className="bg-background text-foreground py-2">Bạch Kim</option>
                <option className="bg-background text-foreground py-2">Kim Cương</option>
              </select>
                  <div className="grid grid-cols-2 gap-4">
                    <Input type="date" value={formData.joinDate} onChange={(e) => setFormData({ ...formData, joinDate: e.target.value })} />
                    <Input type="date" value={formData.expiryDate} onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })} />
                  </div>
                </>
              )}

              <div className="border-t pt-4">
                <Label className="flex items-center gap-2 mb-3"><Palette className="w-5 h-5" />Tùy chỉnh</Label>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Màu chính</Label><Input type="color" value={customization.primaryColor} onChange={(e) => setCustomization({ ...customization, primaryColor: e.target.value })} /></div>
                  <div><Label>Màu chữ</Label><Input type="color" value={customization.textColor} onChange={(e) => setCustomization({ ...customization, textColor: e.target.value })} /></div>
                </div>
                <div className="mt-3">
                  <Label><Type className="w-4 h-4 inline mr-1" />Font</Label>
                  <select 
                    value={customization.fontFamily} 
                    onChange={(e) => setCustomization({ ...customization, fontFamily: e.target.value })} 
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm mt-2 relative z-50 cursor-pointer hover:border-primary focus:ring-2 focus:ring-primary"
                  >
                    {FONTS.map(f => <option key={f.value} value={f.value} className="bg-background text-foreground py-2">{f.label}</option>)}
                  </select>
                </div>
                
                <div className="mt-4 pt-4 border-t space-y-3">
                  <Label className="font-semibold">Bố cục & Hiệu ứng</Label>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-xs">Vị trí ảnh</Label>
                      <select 
                        value={customization.photoPosition} 
                        onChange={(e) => setCustomization({ ...customization, photoPosition: e.target.value as "left" | "right" })} 
                        className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm mt-1 relative z-50 cursor-pointer hover:border-primary focus:ring-2 focus:ring-primary"
                      >
                        <option value="left" className="bg-background text-foreground py-2">Trái</option>
                        <option value="right" className="bg-background text-foreground py-2">Phải</option>
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs">Kích thước ảnh</Label>
                      <select 
                        value={customization.photoSize} 
                        onChange={(e) => setCustomization({ ...customization, photoSize: e.target.value as "small" | "medium" | "large" })} 
                        className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm mt-1 relative z-50 cursor-pointer hover:border-primary focus:ring-2 focus:ring-primary"
                      >
                        <option value="small" className="bg-background text-foreground py-2">Nhỏ</option>
                        <option value="medium" className="bg-background text-foreground py-2">Trung bình</option>
                        <option value="large" className="bg-background text-foreground py-2">Lớn</option>
                      </select>
                    </div>
                  </div>
                  
                  <div>
                    <Label className="text-xs">Vị trí QR code</Label>
                    <select 
                      value={customization.qrPosition} 
                      onChange={(e) => setCustomization({ ...customization, qrPosition: e.target.value as any })} 
                      className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm mt-1 relative z-50 cursor-pointer hover:border-primary focus:ring-2 focus:ring-primary"
                    >
                      <option value="bottom-right" className="bg-background text-foreground py-2">Phải dưới</option>
                      <option value="bottom-left" className="bg-background text-foreground py-2">Trái dưới</option>
                      <option value="top-right" className="bg-background text-foreground py-2">Phải trên</option>
                      <option value="top-left" className="bg-background text-foreground py-2">Trái trên</option>
                    </select>
                  </div>
                  
                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id="photoBorder" checked={customization.photoBorder} onChange={(e) => setCustomization({ ...customization, photoBorder: e.target.checked })} className="w-4 h-4" />
                      <Label htmlFor="photoBorder" className="text-sm cursor-pointer">Viền ảnh</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <input type="checkbox" id="photoShadow" checked={customization.photoShadow} onChange={(e) => setCustomization({ ...customization, photoShadow: e.target.checked })} className="w-4 h-4" />
                      <Label htmlFor="photoShadow" className="text-sm cursor-pointer">Bóng đổ</Label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-accent rounded-lg">
                <Label className="text-sm font-medium">Xem trước real-time</Label>
                <input 
                  type="checkbox" 
                  checked={previewMode} 
                  onChange={(e) => setPreviewMode(e.target.checked)} 
                  className="w-5 h-5 cursor-pointer"
                />
              </div>

              <select 
                value={exportSize} 
                onChange={(e) => setExportSize(e.target.value as ExportSize)} 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm relative z-50 cursor-pointer hover:border-primary focus:ring-2 focus:ring-primary"
              >
                {SIZE_OPTIONS.map(s => <option key={s.value} value={s.value} className="bg-background text-foreground py-2">{s.label}</option>)}
              </select>

              <div className="flex gap-3">
                <Button onClick={handleGenerate} disabled={!photo || !formData.fullName.trim() || isGenerating || (cardType === "social" && !selectedPlatform)} className="flex-1">
                  {isGenerating ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Đang tạo...</> : 'Tạo thẻ'}
                </Button>
                <Button onClick={handleReset} variant="outline"><RefreshCw className="w-4 h-4" /></Button>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-xl">
            <CardContent className="p-6">
              <h2 className="text-xl font-semibold mb-4">Xem trước</h2>
              <div className="bg-muted rounded-lg p-4 min-h-[400px] flex items-center justify-center">
                {isGenerating ? (
                  <div className="text-center">
                    <Loader2 className="w-12 h-12 mx-auto mb-4 animate-spin text-primary" />
                    <p className="text-muted-foreground">Đang tạo...</p>
                  </div>
                ) : resultImage ? (
                  <div className="w-full">
                    <img src={resultImage} alt="Card" className="w-full rounded-lg shadow-lg" />
                    
                    <div className="mt-4 space-y-3">
                      <div className="flex gap-3 items-center">
                        <Select value={exportFormat} onValueChange={(v) => setExportFormat(v as ExportFormat)}>
                          <SelectTrigger className="flex-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="png">PNG - Chất lượng cao</SelectItem>
                            <SelectItem value="jpg">JPG - Nén nhẹ</SelectItem>
                            <SelectItem value="pdf">PDF - Tài liệu</SelectItem>
                            <SelectItem value="svg">SVG - Vector</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button onClick={handleDownload} className="flex-shrink-0">
                          <Download className="w-4 h-4 mr-2" />Tải xuống
                        </Button>
                      </div>
                      
                      {currentCardId && (
                        <Button onClick={() => handleShare(currentCardId)} variant="outline" className="w-full">
                          <Share2 className="w-4 h-4 mr-2" />Chia sẻ
                        </Button>
                      )}
                    </div>
                    
                    <Button onClick={() => navigate('/studio')} variant="link" className="w-full mt-2">
                      Remix ảnh trong Studio →
                    </Button>
                  </div>
                ) : (
                  <div className="text-center">
                    <ImageIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
                    <p className="text-muted-foreground">Chưa có thẻ</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {user && (
          <Card className="mt-8 shadow-xl">
            <CardContent className="p-6">
              <h2 className="text-2xl font-semibold mb-4">Thư viện</h2>
              {isLoadingGallery ? (
                <div className="text-center py-8"><Loader2 className="w-8 h-8 mx-auto animate-spin text-primary" /></div>
              ) : savedIDs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">Chưa có thẻ</div>
              ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {savedIDs.map((card) => (
                    <Card key={card.id} className="overflow-hidden hover:shadow-lg transition">
                      <div className="relative">
                        <img src={card.result_url} alt="Card" className="w-full h-48 object-cover" />
                        <div className="absolute top-2 right-2 flex gap-2">
                          <Button size="sm" variant="secondary" onClick={() => handleLoadID(card)} className="h-8 w-8 p-0"><RefreshCw className="w-4 h-4" /></Button>
                          <Button size="sm" variant="outline" onClick={() => handleShare(card.id)} className="h-8 w-8 p-0 bg-background"><Share2 className="w-4 h-4" /></Button>
                          <Button size="sm" variant="destructive" onClick={() => handleDeleteID(card.id)} className="h-8 w-8 p-0"><Trash2 className="w-4 h-4" /></Button>
                        </div>
                      </div>
                      <div className="p-3">
                        <p className="font-semibold">{card.full_name}</p>
                        <p className="text-sm text-muted-foreground capitalize">{card.platform}</p>
                        <p className="text-xs text-muted-foreground">{new Date(card.created_at).toLocaleDateString('vi-VN')}</p>
                        {card.is_public && <span className="inline-block mt-2 px-2 py-1 bg-primary/10 text-primary text-xs rounded-full">Đã chia sẻ</span>}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chia sẻ thẻ</DialogTitle>
            <DialogDescription>Chia sẻ qua link hoặc mạng xã hội</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input value={shareUrl} readOnly className="flex-1" />
              <Button size="icon" onClick={copyShareLink}><Copy className="w-4 h-4" /></Button>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => shareToSocial('facebook')} className="flex-1" variant="outline"><Facebook className="w-4 h-4 mr-2" />Facebook</Button>
              <Button onClick={() => shareToSocial('twitter')} className="flex-1" variant="outline"><Twitter className="w-4 h-4 mr-2" />Twitter</Button>
            </div>
            <div className="pt-4 border-t text-center">
              <p className="text-sm text-muted-foreground mb-2">QR code:</p>
              <div className="flex justify-center bg-white p-4 rounded"><div id="share-qr" /></div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={presetDialogOpen} onOpenChange={setPresetDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Lưu mẫu thiết kế</DialogTitle>
            <DialogDescription>Lưu cài đặt hiện tại để sử dụng lại sau</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tên mẫu *</Label>
              <Input 
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                placeholder="VD: Thẻ công ty chính thức"
                className="mt-2"
              />
            </div>
            <div className="p-4 bg-muted rounded-lg space-y-2 text-sm">
              <p className="font-semibold">Thông tin sẽ được lưu:</p>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>Loại thẻ: <span className="font-medium">{CARD_TYPES.find(t => t.value === cardType)?.label}</span></li>
                <li>Template: <span className="font-medium">{TEMPLATES.find(t => t.value === selectedTemplate)?.label}</span></li>
                <li>Màu sắc & font chữ</li>
                <li>Thông tin cơ bản: Họ tên, SĐT, Email, v.v.</li>
              </ul>
            </div>
            <div className="flex gap-2">
              <Button onClick={saveTemplatePreset} className="flex-1">Lưu mẫu</Button>
              <Button onClick={() => setPresetDialogOpen(false)} variant="outline" className="flex-1">Hủy</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </>
  );
}