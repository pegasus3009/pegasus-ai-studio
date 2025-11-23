import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/LanguageContext";
import { Camera, Coffee, Building2, Trees, Home, Sparkles, User, Palette, Mountain, Users } from "lucide-react";

interface ScenePreset {
  id: string;
  icon: React.ReactNode;
  nameEn: string;
  nameVi: string;
  descriptionEn: string;
  descriptionVi: string;
  basePrompt: string;
  category: string;
}

const scenePresets: ScenePreset[] = [
  {
    id: "studio-portrait",
    icon: <Camera className="w-5 h-5" />,
    nameEn: "Studio Portrait",
    nameVi: "Chân Dung Studio",
    descriptionEn: "Professional studio setup with controlled lighting",
    descriptionVi: "Thiết lập studio chuyên nghiệp với ánh sáng kiểm soát",
    basePrompt: "Professional portrait photography in modern studio, clean white seamless background, professional lighting setup with key light at 45 degrees, fill light to soften shadows, rim light for depth, subject centered in frame, sharp focus on eyes, soft bokeh background, high-end commercial photography quality",
    category: "Portrait"
  },
  {
    id: "coffee-shop",
    icon: <Coffee className="w-5 h-5" />,
    nameEn: "Coffee Shop",
    nameVi: "Quán Cà Phê",
    descriptionEn: "Cozy cafe ambiance with warm lighting",
    descriptionVi: "Không gian quán cafe ấm cúng với ánh sáng vàng",
    basePrompt: "Cozy urban coffee shop interior, warm ambient lighting from pendant lamps and natural window light, rustic wooden tables and chairs, exposed brick walls, vintage decor, steaming coffee cups on table, soft afternoon glow filtering through large windows, relaxed and inviting atmosphere, warm color palette with brown and cream tones",
    category: "Indoor"
  },
  {
    id: "urban-street",
    icon: <Building2 className="w-5 h-5" />,
    nameEn: "Urban Street",
    nameVi: "Phố Đô Thị",
    descriptionEn: "Modern city street with urban architecture",
    descriptionVi: "Phố thành phố hiện đại với kiến trúc đô thị",
    basePrompt: "Modern urban street scene, contemporary architecture with glass buildings and storefronts, clean sidewalks with street lamps, late afternoon golden hour light creating long shadows, city life atmosphere, depth created by perspective lines leading into distance, urban color palette with cool grays and warm accent colors from signage",
    category: "Outdoor"
  },
  {
    id: "nature-landscape",
    icon: <Trees className="w-5 h-5" />,
    nameEn: "Nature Landscape",
    nameVi: "Phong Cảnh Thiên Nhiên",
    descriptionEn: "Natural outdoor setting with trees and greenery",
    descriptionVi: "Khung cảnh ngoài trời tự nhiên với cây xanh",
    basePrompt: "Serene natural landscape, lush green forest clearing with tall trees, dappled sunlight filtering through canopy creating beautiful light patterns, soft grass underfoot, gentle breeze moving leaves, peaceful atmosphere, natural color palette with vibrant greens and earth tones, depth of field showing layered vegetation from foreground to background",
    category: "Outdoor"
  },
  {
    id: "modern-indoor",
    icon: <Home className="w-5 h-5" />,
    nameEn: "Modern Indoor",
    nameVi: "Nội Thất Hiện Đại",
    descriptionEn: "Contemporary interior with minimalist design",
    descriptionVi: "Nội thất đương đại với thiết kế tối giản",
    basePrompt: "Modern minimalist interior space, clean lines and contemporary furniture, large windows with natural light, neutral color palette of whites, grays and warm wood tones, open floor plan, designer lighting fixtures, architectural details like textured walls or statement pieces, sophisticated and elegant atmosphere, professional interior photography quality",
    category: "Indoor"
  },
  {
    id: "creative-studio",
    icon: <Palette className="w-5 h-5" />,
    nameEn: "Creative Studio",
    nameVi: "Studio Sáng Tạo",
    descriptionEn: "Artistic workspace with creative elements",
    descriptionVi: "Không gian làm việc nghệ thuật với yếu tố sáng tạo",
    basePrompt: "Artistic creative studio space, colorful and inspiring atmosphere, art supplies and creative tools visible, natural light from large windows mixing with warm artificial lighting, exposed elements like brick or concrete, creative chaos organized aesthetically, vibrant color pops against neutral base, artistic and authentic vibe",
    category: "Indoor"
  },
  {
    id: "fashion-editorial",
    icon: <Sparkles className="w-5 h-5" />,
    nameEn: "Fashion Editorial",
    nameVi: "Thời Trang Editorial",
    descriptionEn: "High-fashion photography setup",
    descriptionVi: "Bối cảnh chụp thời trang cao cấp",
    basePrompt: "High-fashion editorial photography setting, dramatic lighting with strong contrasts, minimalist background or abstract textured backdrop, professional styling and composition, emphasis on fashion and pose, editorial color grading with rich tones, sophisticated and artistic atmosphere, magazine-quality commercial photography",
    category: "Portrait"
  },
  {
    id: "mountain-vista",
    icon: <Mountain className="w-5 h-5" />,
    nameEn: "Mountain Vista",
    nameVi: "Núi Non Hùng Vĩ",
    descriptionEn: "Majestic mountain scenery with dramatic views",
    descriptionVi: "Phong cảnh núi non hùng vĩ với tầm nhìn ấn tượng",
    basePrompt: "Majestic mountain landscape, dramatic peaks with snow-capped summits, expansive vista with layered mountain ranges fading into distance, dynamic sky with interesting cloud formations, golden hour or blue hour lighting creating atmospheric mood, epic scale and grandeur, rich color palette from deep blues to warm golden tones, cinematic landscape photography",
    category: "Outdoor"
  },
  {
    id: "lifestyle-casual",
    icon: <User className="w-5 h-5" />,
    nameEn: "Lifestyle Casual",
    nameVi: "Lifestyle Thoải Mái",
    descriptionEn: "Natural lifestyle photography setting",
    descriptionVi: "Bối cảnh chụp lifestyle tự nhiên",
    basePrompt: "Casual lifestyle photography setting, authentic and relaxed atmosphere, natural environment like home or everyday location, soft natural lighting from windows, candid moments and genuine expressions, warm and inviting mood, lifestyle color grading with natural tones, relatable and comfortable vibe, documentary-style authenticity",
    category: "Portrait"
  },
  {
    id: "group-social",
    icon: <Users className="w-5 h-5" />,
    nameEn: "Group Social",
    nameVi: "Nhóm Bạn Bè",
    descriptionEn: "Social gathering with multiple people",
    descriptionVi: "Tụ tập xã hội với nhiều người",
    basePrompt: "Social group gathering scene, friendly and energetic atmosphere, multiple people interacting naturally, well-lit environment with balanced lighting for group shots, dynamic composition showing connections between people, warm and welcoming color palette, authentic social moments, depth showing full scene context",
    category: "Portrait"
  }
];

interface ScenePresetLibraryProps {
  onSelectPreset: (preset: ScenePreset) => void;
}

export function ScenePresetLibrary({ onSelectPreset }: ScenePresetLibraryProps) {
  const { language } = useLanguage();

  const categories = Array.from(new Set(scenePresets.map(p => p.category)));

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-2xl font-semibold mb-2">
          {language === "vi" ? "Thư Viện Bối Cảnh" : "Scene Preset Library"}
        </h3>
        <p className="text-muted-foreground">
          {language === "vi" 
            ? "Chọn một bối cảnh sẵn có để tạo 5 biến thể nhanh chóng" 
            : "Choose a pre-made scene to generate 5 variations quickly"}
        </p>
      </div>

      {categories.map(category => (
        <div key={category} className="space-y-3">
          <h4 className="font-semibold text-lg flex items-center gap-2">
            <Badge variant="secondary">{category}</Badge>
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scenePresets
              .filter(preset => preset.category === category)
              .map(preset => (
                <Card 
                  key={preset.id} 
                  className="cursor-pointer hover:border-primary transition-colors"
                  onClick={() => onSelectPreset(preset)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        {preset.icon}
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-base">
                          {language === "vi" ? preset.nameVi : preset.nameEn}
                        </CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm">
                      {language === "vi" ? preset.descriptionVi : preset.descriptionEn}
                    </CardDescription>
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
