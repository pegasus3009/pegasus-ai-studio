import { CreditCard } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useLanguage } from "@/contexts/LanguageContext";

export const SocialIDTemplates = () => {
  const navigate = useNavigate();
  const { t, language } = useLanguage();

  const templates = [
    {
      name: "Instagram",
      color: "#E1306C",
      gradient: "from-purple-500 via-pink-500 to-orange-500",
      icon: "@username",
      size: "1080x1350px (4:5)",
      formats: "PNG, JPG, PDF",
      platform: "Instagram"
    },
    {
      name: "Facebook",
      color: "#1877F2",
      gradient: "from-blue-600 to-blue-400",
      icon: "f",
      size: "1200x1500px (4:5)",
      formats: "PNG, JPG, PDF",
      platform: "Facebook"
    },
    {
      name: "LinkedIn",
      color: "#0A66C2",
      gradient: "from-blue-700 to-blue-500",
      icon: "in",
      size: "1584x396px (4:1)",
      formats: "PNG, JPG, PDF",
      platform: "LinkedIn"
    },
    {
      name: "Twitter/X",
      color: "#000000",
      gradient: "from-gray-900 to-gray-700",
      icon: "𝕏",
      size: "1500x500px (3:1)",
      formats: "PNG, JPG, PDF",
      platform: "X/Twitter"
    },
    {
      name: "TikTok",
      color: "#FF0050",
      gradient: "from-black via-pink-600 to-cyan-400",
      icon: "♪",
      size: "1080x1350px (4:5)",
      formats: "PNG, JPG, PDF",
      platform: "TikTok"
    },
    {
      name: "YouTube",
      color: "#FF0000",
      gradient: "from-red-600 to-red-400",
      icon: "▶",
      size: "2560x1440px (16:9)",
      formats: "PNG, JPG, PDF",
      platform: "YouTube"
    },
    {
      name: "Professional Business Card",
      color: "#6366F1",
      gradient: "from-indigo-600 to-purple-500",
      icon: "💼",
      size: "1050x600px (7:4)",
      formats: "PNG, JPG, PDF",
      platform: language === 'vi' ? 'Đa nền tảng' : 'Multi-platform'
    },
    {
      name: "Minimal",
      color: "#10B981",
      gradient: "from-white to-gray-100",
      icon: "✨",
      size: "1080x1080px (1:1)",
      formats: "PNG, JPG, PDF, SVG",
      platform: language === 'vi' ? 'Đa nền tảng' : 'Multi-platform'
    },
  ];

  return (
    <>
      {/* Header */}
      <div className="text-center space-y-3 p-6 rounded-xl bg-gradient-to-br from-[hsl(var(--feature-social-id))]/10 to-[hsl(var(--feature-social-id))]/5 border border-[hsl(var(--feature-social-id))]/30">
        <div className="inline-flex items-center justify-center p-3 rounded-full bg-[hsl(var(--feature-social-id))]/20">
          <CreditCard className="w-8 h-8 text-[hsl(var(--feature-social-id))]" />
        </div>
        <h2 className="text-2xl font-bold text-foreground">
          {t("editor.social_id_title", "Tạo Thẻ ID Mạng Xã Hội")}
        </h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          {t("editor.social_id_description", "Tạo danh thiếp và thẻ ID chuyên nghiệp cho các nền tảng mạng xã hội. Chọn mẫu thiết kế phù hợp và tùy chỉnh theo phong cách của bạn.")}
        </p>
      </div>

      {/* Template Preview Grid */}
      <div>
        <h3 className="text-lg font-semibold mb-4 text-foreground">
          {t("editor.social_id_templates", "Mẫu Thiết Kế Phổ Biến")}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {templates.map((template) => (
            <Tooltip key={template.name}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => navigate("/social-network-id")}
                  className="group relative overflow-hidden rounded-lg border-2 border-border transition-all duration-300 hover:scale-105"
                  style={{
                    ['--template-glow-color' as string]: template.color,
                  }}
                >
                  {/* Card Content */}
                  <div className={`aspect-[3/4] bg-gradient-to-br ${template.gradient} p-4 flex flex-col justify-between`}>
                    <div className={`text-xs font-semibold ${template.name === 'Minimal' ? 'text-gray-900' : 'text-white'}`}>
                      {template.icon}
                    </div>
                    <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm mx-auto" />
                    <div className="space-y-1">
                      <div className="h-3 bg-white/30 rounded-full w-3/4 mx-auto" />
                      <div className="h-2 bg-white/20 rounded-full w-1/2 mx-auto" />
                    </div>
                  </div>
                  
                  {/* Hover Overlay with Platform Name */}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                    <span className={`opacity-0 group-hover:opacity-100 transition-opacity font-semibold ${template.name === 'Minimal' ? 'text-gray-900' : 'text-white'}`}>
                      {template.name}
                    </span>
                  </div>
                  
                  {/* Platform-specific glow effect */}
                  <div 
                    className="absolute -inset-1 opacity-0 group-hover:opacity-100 blur-xl transition-opacity duration-300 -z-10"
                    style={{
                      background: `radial-gradient(circle at center, ${template.color}40 0%, transparent 70%)`
                    }}
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <div className="space-y-1">
                  <p className="font-semibold">{template.name}</p>
                  <p className="text-xs text-muted-foreground">📐 {language === 'vi' ? 'Kích thước' : 'Size'}: {template.size}</p>
                  <p className="text-xs text-muted-foreground">💾 {language === 'vi' ? 'Xuất' : 'Export'}: {template.formats}</p>
                  <p className="text-xs text-muted-foreground">📱 {language === 'vi' ? 'Nền tảng' : 'Platform'}: {template.platform}</p>
                </div>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>
    </>
  );
};
