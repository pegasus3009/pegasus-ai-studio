import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, X, Crown, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

interface Feature {
  name: string;
  free: boolean | string;
  premium: boolean | string;
}

const features: Feature[] = [
  { name: "Chỉnh sửa ảnh cơ bản", free: true, premium: true },
  { name: "Áp dụng phong cách AI", free: "5 lần/ngày", premium: "Không giới hạn" },
  { name: "Khôi phục ảnh cũ", free: "3 lần/ngày", premium: "Không giới hạn" },
  { name: "Truy cập xu hướng mới nhất", free: true, premium: true },
  { name: "Lưu ảnh đã xử lý", free: "10 ảnh", premium: "Không giới hạn" },
  { name: "Quảng cáo", free: "Có", premium: "Không có" },
  { name: "Blend nhiều phong cách", free: false, premium: true },
  { name: "Điều chỉnh cường độ phong cách", free: false, premium: true },
  { name: "Thư viện phong cách yêu thích", free: false, premium: true },
  { name: "Xuất ảnh chất lượng cao", free: "HD", premium: "4K" },
  { name: "Xử lý hàng loạt", free: false, premium: true },
  { name: "Hỗ trợ ưu tiên", free: false, premium: true },
  { name: "API Access", free: false, premium: true },
];

export default function PricingComparison() {
  const { user } = useAuth();

  const renderFeatureValue = (value: boolean | string) => {
    if (typeof value === "boolean") {
      return value ? (
        <Check className="w-5 h-5 text-primary" />
      ) : (
        <X className="w-5 h-5 text-muted-foreground" />
      );
    }
    return <span className="text-sm font-medium">{value}</span>;
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-24 pb-12 px-4">
        <div className="container mx-auto max-w-6xl">
          {/* Hero Section */}
          <div className="text-center mb-12 animate-slide-up">
            <h1 className="text-5xl font-bold mb-4 bg-gradient-primary bg-clip-text text-transparent">
              So sánh gói dịch vụ
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Chọn gói phù hợp với nhu cầu của bạn. Nâng cấp bất cứ lúc nào.
            </p>
          </div>

          {/* Pricing Cards */}
          <div className="grid md:grid-cols-2 gap-8 mb-12">
            {/* Free Plan */}
            <Card className="p-8 animate-slide-up">
              <div className="text-center mb-6">
                <Sparkles className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h2 className="text-2xl font-bold mb-2">Free</h2>
                <div className="text-4xl font-bold mb-2">$0</div>
                <p className="text-muted-foreground">Miễn phí mãi mãi</p>
              </div>
              {!user && (
                <Link to="/auth">
                  <Button variant="outline" className="w-full" size="lg">
                    Bắt đầu miễn phí
                  </Button>
                </Link>
              )}
            </Card>

            {/* Premium Plan */}
            <Card className="p-8 border-2 border-primary relative animate-slide-up" style={{ animationDelay: '0.1s' }}>
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <span className="bg-gradient-primary text-white px-4 py-1 rounded-full text-sm font-semibold">
                  Phổ biến nhất
                </span>
              </div>
              <div className="text-center mb-6">
                <Crown className="w-12 h-12 mx-auto mb-4 text-primary" />
                <h2 className="text-2xl font-bold mb-2">Premium</h2>
                <div className="text-4xl font-bold mb-2">$9.99</div>
                <p className="text-muted-foreground">mỗi tháng</p>
              </div>
              <Link to="/premium">
                <Button className="w-full bg-gradient-primary hover:opacity-90" size="lg">
                  Nâng cấp ngay
                </Button>
              </Link>
            </Card>
          </div>

          {/* Feature Comparison Table */}
          <Card className="p-8 animate-slide-up" style={{ animationDelay: '0.2s' }}>
            <h2 className="text-2xl font-bold mb-6 text-center">So sánh chi tiết tính năng</h2>
            
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-4 px-4 font-semibold">Tính năng</th>
                    <th className="text-center py-4 px-4 font-semibold">
                      <Sparkles className="w-5 h-5 mx-auto mb-1 text-muted-foreground" />
                      Free
                    </th>
                    <th className="text-center py-4 px-4 font-semibold">
                      <Crown className="w-5 h-5 mx-auto mb-1 text-primary" />
                      Premium
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {features.map((feature, index) => (
                    <tr
                      key={index}
                      className="border-b border-border hover:bg-muted/30 transition-colors"
                    >
                      <td className="py-4 px-4">{feature.name}</td>
                      <td className="py-4 px-4 text-center">
                        {renderFeatureValue(feature.free)}
                      </td>
                      <td className="py-4 px-4 text-center">
                        {renderFeatureValue(feature.premium)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* CTA Section */}
          <div className="text-center mt-12 animate-slide-up" style={{ animationDelay: '0.3s' }}>
            <h2 className="text-3xl font-bold mb-4">Sẵn sàng nâng cấp?</h2>
            <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
              Mở khóa toàn bộ sức mạnh của Pegasus AI và đưa việc chỉnh sửa ảnh của bạn lên một tầm cao mới.
            </p>
            <Link to="/premium">
              <Button size="lg" className="bg-gradient-primary hover:opacity-90">
                <Crown className="w-5 h-5 mr-2" />
                Nâng cấp Premium ngay
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
