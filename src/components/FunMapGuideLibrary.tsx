import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { 
  LogIn, 
  Menu, 
  MapPin, 
  Settings, 
  Wand2, 
  Image, 
  CheckCircle2, 
  ArrowRight,
  Play,
  ChevronRight,
  BookOpen,
  Lightbulb,
  AlertCircle,
  Upload,
  Edit3,
  Download
} from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface GuideStep {
  id: number;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  icon: React.ReactNode;
  tips?: string[];
  tipsEn?: string[];
  image?: string;
}

const FUNMAP_GUIDE_STEPS: GuideStep[] = [
  {
    id: 1,
    title: "Đăng nhập tài khoản",
    titleEn: "Sign in to your account",
    description: "Truy cập trang web và nhấn nút 'Đăng nhập' ở góc trên bên phải. Bạn có thể đăng nhập bằng email hoặc tài khoản Google.",
    descriptionEn: "Access the website and click the 'Sign In' button in the top right corner. You can sign in using email or Google account.",
    icon: <LogIn className="w-5 h-5" />,
    tips: [
      "Nếu chưa có tài khoản, bạn có thể đăng ký miễn phí",
      "Sau khi đăng ký, bạn sẽ nhận được credits miễn phí để thử nghiệm"
    ],
    tipsEn: [
      "If you don't have an account, you can register for free",
      "After registration, you will receive free credits to try out"
    ]
  },
  {
    id: 2,
    title: "Vào menu Studio",
    titleEn: "Go to Studio menu",
    description: "Từ thanh menu chính, nhấn vào 'Studio' hoặc 'Công cụ AI' để mở giao diện Studio với đầy đủ các tính năng sáng tạo.",
    descriptionEn: "From the main menu bar, click on 'Studio' or 'AI Tools' to open the Studio interface with all creative features.",
    icon: <Menu className="w-5 h-5" />,
    tips: [
      "Studio là nơi tập trung tất cả các công cụ AI của chúng tôi",
      "Bạn có thể chọn 'Fun Map' trực tiếp từ dropdown menu"
    ],
    tipsEn: [
      "Studio is where all our AI tools are centralized",
      "You can select 'Fun Map' directly from the dropdown menu"
    ]
  },
  {
    id: 3,
    title: "Chọn tab 'Bản đồ 3D' (Fun Map)",
    titleEn: "Select '3D Map' (Fun Map) tab",
    description: "Trong Studio, cuộn xuống hoặc tìm tab 'Bản đồ 3D' / 'Fun Map' trong danh sách các công cụ. Nhấn vào để mở công cụ tạo bản đồ.",
    descriptionEn: "In Studio, scroll down or find the '3D Map' / 'Fun Map' tab in the tools list. Click to open the map generator.",
    icon: <MapPin className="w-5 h-5" />,
    tips: [
      "Tab Fun Map nằm trong nhóm 'Công cụ sáng tạo'",
      "Giao diện có 2 tab con: 'Tạo mới' và 'Lịch sử'"
    ],
    tipsEn: [
      "Fun Map tab is in the 'Creative Tools' group",
      "The interface has 2 sub-tabs: 'Create' and 'History'"
    ]
  },
  {
    id: 4,
    title: "Nhập địa điểm muốn tạo bản đồ",
    titleEn: "Enter the location for your map",
    description: "Trong ô 'Địa điểm', nhập tên thành phố, khu vực hoặc địa danh bạn muốn tạo bản đồ. Ví dụ: 'Hà Nội', 'Phố cổ Hội An', 'Đà Nẵng', 'Tokyo'...",
    descriptionEn: "In the 'Location' field, enter the city name, area, or landmark you want to create a map for. Examples: 'Hanoi', 'Hoi An Ancient Town', 'Da Nang', 'Tokyo'...",
    icon: <Edit3 className="w-5 h-5" />,
    tips: [
      "Địa điểm càng cụ thể, bản đồ càng chi tiết",
      "Có thể nhập bằng tiếng Việt hoặc tiếng Anh",
      "Ví dụ: 'Phố đi bộ Nguyễn Huệ, TP.HCM' sẽ cho kết quả tốt hơn 'Sài Gòn'"
    ],
    tipsEn: [
      "The more specific the location, the more detailed the map",
      "Can enter in Vietnamese or English",
      "Example: 'Nguyen Hue Walking Street, HCMC' will give better results than just 'Saigon'"
    ]
  },
  {
    id: 5,
    title: "Chọn chủ đề bản đồ",
    titleEn: "Select map theme",
    description: "Chọn một hoặc nhiều chủ đề cho bản đồ như: 'Ẩm thực địa phương', 'Địa điểm nổi tiếng', 'Kiến trúc & Giao thông', 'Lịch sử & Di tích'...",
    descriptionEn: "Select one or more themes for the map such as: 'Local Cuisine', 'Famous Places', 'Architecture & Transport', 'History & Heritage'...",
    icon: <Lightbulb className="w-5 h-5" />,
    tips: [
      "Chọn 'Ẩm thực địa phương' sẽ hiển thị các món ăn đặc sản trên bản đồ",
      "Có thể kết hợp nhiều chủ đề: 'Ẩm thực + Địa điểm nổi tiếng'",
      "Không chọn chủ đề = AI tự động phân tích địa điểm"
    ],
    tipsEn: [
      "Selecting 'Local Cuisine' will show specialty dishes on the map",
      "Can combine multiple themes: 'Cuisine + Famous Places'",
      "Not selecting a theme = AI automatically analyzes the location"
    ]
  },
  {
    id: 6,
    title: "Chọn phong cách bản đồ",
    titleEn: "Select map style",
    description: "Chọn phong cách hình ảnh cho bản đồ. Có thể chọn nhiều phong cách để tạo nhiều phiên bản:\n• Thực tế (Realistic) - Ảnh vệ tinh 3D\n• Tiểu cảnh (Miniature) - Mô hình thu nhỏ\n• Isometric - Game 3D\n• Cổ điển (Classic) - Bản đồ cổ\n• Fantasy Game - Phong cách game nhập vai",
    descriptionEn: "Choose the visual style for your map. You can select multiple styles to create different versions:\n• Realistic - 3D satellite imagery\n• Miniature - Miniature model\n• Isometric - 3D game style\n• Classic - Vintage map\n• Fantasy Game - RPG game style",
    icon: <Settings className="w-5 h-5" />,
    tips: [
      "Chọn nhiều phong cách sẽ tốn nhiều credits hơn (2 credits/style)",
      "Phong cách 'Cổ điển' phù hợp với bản đồ du lịch",
      "Phong cách 'Isometric' phù hợp với infographic"
    ],
    tipsEn: [
      "Selecting multiple styles costs more credits (2 credits/style)",
      "'Classic' style is suitable for travel maps",
      "'Isometric' style is suitable for infographics"
    ]
  },
  {
    id: 7,
    title: "Thiết lập các tùy chọn nâng cao",
    titleEn: "Configure advanced options",
    description: "Tùy chỉnh thêm các tùy chọn:\n• Hiển thị địa danh: Tất cả / Chỉ quan trọng / Không hiển thị\n• Tỷ lệ khung hình: 1:1 (vuông), 16:9 (ngang), 3:4 (dọc)\n• Chất lượng: HD hoặc 4K Ultra HD\n• Ảnh tham khảo: Upload ảnh mẫu (tùy chọn)\n• Ghi chú thêm: Yêu cầu đặc biệt",
    descriptionEn: "Customize additional options:\n• Show landmarks: All / Important only / None\n• Aspect ratio: 1:1 (square), 16:9 (landscape), 3:4 (portrait)\n• Quality: HD or 4K Ultra HD\n• Reference image: Upload sample image (optional)\n• Extra notes: Special requirements",
    icon: <Settings className="w-5 h-5" />,
    tips: [
      "4K Ultra HD cho chất lượng in ấn tốt nhất",
      "Upload ảnh tham khảo giúp AI hiểu phong cách bạn muốn",
      "Ghi chú có thể là: 'Thêm biểu tượng con gà', 'Màu sắc tươi sáng'..."
    ],
    tipsEn: [
      "4K Ultra HD for best print quality",
      "Uploading reference images helps AI understand your desired style",
      "Notes can be: 'Add rooster icon', 'Bright colors'..."
    ]
  },
  {
    id: 8,
    title: "Bước 1: AI Phân tích địa điểm",
    titleEn: "Step 1: AI Location Analysis",
    description: "Nhấn nút 'Bước 1: AI Phân tích' để AI phân tích địa điểm và tạo prompt tự động. AI sẽ:\n• Xác định vị trí địa lý\n• Liệt kê các địa danh nổi bật\n• Đề xuất các yếu tố nên có trên bản đồ\n• Tạo prompt chi tiết",
    descriptionEn: "Click 'Step 1: AI Analysis' button for AI to analyze the location and generate automatic prompt. AI will:\n• Identify geographical location\n• List prominent landmarks\n• Suggest elements for the map\n• Create detailed prompt",
    icon: <Wand2 className="w-5 h-5" />,
    tips: [
      "Quá trình phân tích mất khoảng 10-20 giây",
      "AI sẽ tạo prompt bằng ngôn ngữ bạn đang sử dụng",
      "Bước này không tốn credits"
    ],
    tipsEn: [
      "Analysis takes about 10-20 seconds",
      "AI will create prompt in your current language",
      "This step does not consume credits"
    ]
  },
  {
    id: 9,
    title: "Chỉnh sửa prompt (tùy chọn)",
    titleEn: "Edit prompt (optional)",
    description: "Sau khi AI phân tích xong, bạn có thể xem và chỉnh sửa prompt được tạo tự động. Thêm, bớt hoặc thay đổi các chi tiết theo ý muốn.",
    descriptionEn: "After AI analysis, you can view and edit the auto-generated prompt. Add, remove, or modify details as desired.",
    icon: <Edit3 className="w-5 h-5" />,
    tips: [
      "Thêm chi tiết cụ thể: 'Phố Tràng Tiền với xe điện cổ'",
      "Bỏ bớt nếu prompt quá dài",
      "Nhấn vào các 'Địa danh' đề xuất để thêm nhanh vào prompt"
    ],
    tipsEn: [
      "Add specific details: 'Trang Tien Street with vintage tram'",
      "Remove if prompt is too long",
      "Click suggested 'Landmarks' to quickly add to prompt"
    ]
  },
  {
    id: 10,
    title: "Tạo bản đồ",
    titleEn: "Generate map",
    description: "Nhấn nút 'Tạo ảnh' / 'Tạo bản đồ' để AI bắt đầu tạo hình ảnh. Quá trình này mất khoảng 30-60 giây tùy thuộc vào độ phức tạp và số lượng phong cách đã chọn.",
    descriptionEn: "Click 'Generate Image' / 'Generate Map' button for AI to start creating the image. This process takes about 30-60 seconds depending on complexity and number of selected styles.",
    icon: <Image className="w-5 h-5" />,
    tips: [
      "Mỗi phong cách tốn 2 credits",
      "Nếu chọn 2 phong cách = 4 credits",
      "Ảnh sẽ hiển thị bên cột phải sau khi hoàn thành"
    ],
    tipsEn: [
      "Each style costs 2 credits",
      "If selecting 2 styles = 4 credits",
      "Image will appear in the right column when complete"
    ]
  },
  {
    id: 11,
    title: "Tải xuống và chia sẻ",
    titleEn: "Download and share",
    description: "Sau khi bản đồ được tạo xong:\n• Nhấn 'Tải xuống' để lưu ảnh về máy\n• Nhấn 'Tải tất cả' nếu tạo nhiều phong cách\n• Ảnh sẽ tự động lưu vào 'Lịch sử' để xem lại sau",
    descriptionEn: "After the map is generated:\n• Click 'Download' to save image to device\n• Click 'Download All' if multiple styles were created\n• Image will be automatically saved to 'History' for later viewing",
    icon: <Download className="w-5 h-5" />,
    tips: [
      "Ảnh được lưu ở định dạng PNG chất lượng cao",
      "Có thể dùng để in poster, làm nền desktop...",
      "Tab 'Lịch sử' lưu tất cả bản đồ bạn đã tạo"
    ],
    tipsEn: [
      "Image is saved in high-quality PNG format",
      "Can be used for printing posters, desktop backgrounds...",
      "'History' tab saves all maps you've created"
    ]
  }
];

export function FunMapGuideLibrary() {
  const { language } = useLanguage();
  const [expandedStep, setExpandedStep] = useState<number | null>(1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="p-6 bg-gradient-to-br from-primary/10 via-accent/5 to-background border-primary/20">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-primary/20">
            <BookOpen className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h3 className="text-xl font-bold mb-2">
              {language === "vi" ? "Hướng dẫn tạo Bản đồ 3D" : "3D Map Creation Guide"}
            </h3>
            <p className="text-muted-foreground text-sm">
              {language === "vi" 
                ? "Hướng dẫn chi tiết từng bước để tạo bản đồ 3D đẹp mắt với AI. Làm theo các bước dưới đây để có kết quả tốt nhất."
                : "Detailed step-by-step guide to create beautiful 3D maps with AI. Follow the steps below for the best results."}
            </p>
          </div>
        </div>
      </Card>

      {/* Quick Overview */}
      <Card className="p-4 bg-muted/30">
        <div className="flex items-center gap-2 mb-3">
          <Play className="w-4 h-4 text-primary" />
          <h4 className="font-semibold text-sm">
            {language === "vi" ? "Tổng quan nhanh" : "Quick Overview"}
          </h4>
        </div>
        <div className="flex flex-wrap gap-2">
          {FUNMAP_GUIDE_STEPS.slice(0, 6).map((step, idx) => (
            <Badge 
              key={step.id}
              variant="outline" 
              className="cursor-pointer hover:bg-primary/10 transition-colors"
              onClick={() => setExpandedStep(step.id)}
            >
              <span className="mr-1.5">{idx + 1}.</span>
              {language === "vi" ? step.title.split(' ').slice(0, 3).join(' ') : step.titleEn.split(' ').slice(0, 3).join(' ')}
            </Badge>
          ))}
          <Badge variant="secondary">+{FUNMAP_GUIDE_STEPS.length - 6} {language === "vi" ? "bước nữa" : "more"}</Badge>
        </div>
      </Card>

      {/* Step by Step Guide */}
      <div className="space-y-3">
        <h4 className="font-semibold flex items-center gap-2 text-lg">
          <CheckCircle2 className="w-5 h-5 text-green-500" />
          {language === "vi" ? "Hướng dẫn từng bước" : "Step-by-Step Guide"}
        </h4>
        
        <Accordion 
          type="single" 
          collapsible 
          value={expandedStep?.toString()} 
          onValueChange={(val) => setExpandedStep(val ? parseInt(val) : null)}
          className="space-y-2"
        >
          {FUNMAP_GUIDE_STEPS.map((step, index) => (
            <AccordionItem 
              key={step.id} 
              value={step.id.toString()}
              className="border rounded-lg px-4 bg-card hover:bg-muted/50 transition-colors"
            >
              <AccordionTrigger className="hover:no-underline py-4">
                <div className="flex items-center gap-4 w-full">
                  <div className={cn(
                    "flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold shrink-0",
                    expandedStep === step.id 
                      ? "bg-primary text-primary-foreground" 
                      : "bg-muted text-muted-foreground"
                  )}>
                    {step.id}
                  </div>
                  <div className="flex items-center gap-3 flex-1 text-left">
                    <div className="text-muted-foreground">
                      {step.icon}
                    </div>
                    <span className="font-medium">
                      {language === "vi" ? step.title : step.titleEn}
                    </span>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-4 pt-2">
                <div className="ml-12 space-y-4">
                  {/* Description */}
                  <p className="text-muted-foreground whitespace-pre-line">
                    {language === "vi" ? step.description : step.descriptionEn}
                  </p>
                  
                  {/* Tips */}
                  {((language === "vi" && step.tips) || (language !== "vi" && step.tipsEn)) && (
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 space-y-2">
                      <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-sm font-medium">
                        <Lightbulb className="w-4 h-4" />
                        {language === "vi" ? "Mẹo hay" : "Pro Tips"}
                      </div>
                      <ul className="space-y-1.5 text-sm text-muted-foreground">
                        {(language === "vi" ? step.tips : step.tipsEn)?.map((tip, tipIdx) => (
                          <li key={tipIdx} className="flex items-start gap-2">
                            <ChevronRight className="w-3 h-3 mt-1 shrink-0 text-amber-500" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Next Step Button */}
                  {index < FUNMAP_GUIDE_STEPS.length - 1 && (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-primary"
                      onClick={() => setExpandedStep(FUNMAP_GUIDE_STEPS[index + 1].id)}
                    >
                      {language === "vi" ? "Bước tiếp theo" : "Next Step"}
                      <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      {/* Example Scenario */}
      <Card className="p-6 bg-gradient-to-br from-green-500/10 to-emerald-500/5 border-green-500/20">
        <div className="flex items-start gap-3 mb-4">
          <div className="p-2 rounded-lg bg-green-500/20">
            <MapPin className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
          <div>
            <h4 className="font-semibold">
              {language === "vi" ? "Ví dụ thực tế: Tạo bản đồ Hà Nội" : "Real Example: Create Hanoi Map"}
            </h4>
            <p className="text-sm text-muted-foreground">
              {language === "vi" 
                ? "Áp dụng các bước trên với ví dụ cụ thể" 
                : "Apply the above steps with a specific example"}
            </p>
          </div>
        </div>
        
        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-3">
            <Badge className="shrink-0">1</Badge>
            <span>{language === "vi" ? 'Nhập địa điểm: "Hà Nội" hoặc "Phố cổ Hà Nội"' : 'Enter location: "Hanoi" or "Hanoi Old Quarter"'}</span>
          </div>
          <div className="flex items-start gap-3">
            <Badge className="shrink-0">2</Badge>
            <span>{language === "vi" ? 'Chọn chủ đề: "Ẩm thực địa phương"' : 'Select theme: "Local Cuisine"'}</span>
          </div>
          <div className="flex items-start gap-3">
            <Badge className="shrink-0">3</Badge>
            <span>{language === "vi" ? 'Chọn phong cách: "Thực tế" + "Cổ điển"' : 'Select styles: "Realistic" + "Classic"'}</span>
          </div>
          <div className="flex items-start gap-3">
            <Badge className="shrink-0">4</Badge>
            <span>{language === "vi" ? 'Tùy chọn: Hiển thị tất cả địa danh, Tỷ lệ 16:9, Chất lượng 4K' : 'Options: Show all landmarks, Ratio 16:9, Quality 4K'}</span>
          </div>
          <div className="flex items-start gap-3">
            <Badge className="shrink-0">5</Badge>
            <span>{language === "vi" ? 'Ghi chú thêm: "Nhấn mạnh phở, bún chả, cà phê trứng"' : 'Extra notes: "Emphasize pho, bun cha, egg coffee"'}</span>
          </div>
          <div className="flex items-start gap-3">
            <Badge className="shrink-0">6</Badge>
            <span>{language === "vi" ? 'Nhấn "Bước 1: AI Phân tích" → Chỉnh sửa prompt → Nhấn "Tạo ảnh"' : 'Click "Step 1: AI Analysis" → Edit prompt → Click "Generate Image"'}</span>
          </div>
        </div>
      </Card>

      {/* Notes */}
      <Card className="p-4 bg-blue-500/10 border-blue-500/20">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-blue-600 dark:text-blue-400 mb-1">
              {language === "vi" ? "Lưu ý quan trọng" : "Important Notes"}
            </p>
            <ul className="space-y-1 text-muted-foreground">
              <li>• {language === "vi" ? "Mỗi bản đồ tốn 2 credits/phong cách" : "Each map costs 2 credits/style"}</li>
              <li>• {language === "vi" ? "Bước phân tích AI (Bước 1) miễn phí" : "AI analysis step (Step 1) is free"}</li>
              <li>• {language === "vi" ? "Tất cả bản đồ được lưu trong tab 'Lịch sử'" : "All maps are saved in the 'History' tab"}</li>
              <li>• {language === "vi" ? "Có thể tải xuống không giới hạn" : "Unlimited downloads available"}</li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
