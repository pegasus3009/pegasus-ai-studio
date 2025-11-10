import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Wand2, Image, Copy } from "lucide-react";
import { Link } from "react-router-dom";

export const Hero = () => {
  return (
    <section className="relative pt-32 pb-20 px-4 overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-hero -z-10" />
      <div className="absolute top-20 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-20 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl -z-10" />

      <div className="container mx-auto max-w-6xl">
        <div className="text-center space-y-8 animate-slide-up">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-foreground">AI-Powered Image Processing</span>
          </div>

          {/* Heading */}
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight">
            Transform Your Photos
            <br />
            <span className="bg-gradient-primary bg-clip-text text-transparent">
              With AI Magic
            </span>
          </h1>

          {/* Description */}
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Restore old memories, edit with precision, and create trending content with our powerful AI-driven photo editing platform.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link to="/editor">
              <Button size="lg" className="bg-cta hover:bg-cta/90 text-cta-foreground shadow-lg hover:shadow-xl transition-all group">
                Start Creating
                <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            <Link to="/trends">
              <Button size="lg" variant="outline" className="border-primary/30 hover:bg-primary/5">
                Explore Trends
              </Button>
            </Link>
          </div>

          {/* Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 max-w-4xl mx-auto">
            <Link to="/editor" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border border-border hover:shadow-lg transition-all bg-gradient-to-br from-[hsl(var(--feature-enhance))]/10 to-[hsl(var(--feature-enhance))]/5 hover:from-[hsl(var(--feature-enhance))]/15 hover:to-[hsl(var(--feature-enhance))]/10">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-enhance))]/20 group-hover:bg-[hsl(var(--feature-enhance))]/30 transition-colors">
                  <Wand2 className="w-8 h-8 text-[hsl(var(--feature-enhance))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">AI Enhance</h3>
                <p className="text-sm text-muted-foreground text-center">
                  Nâng cao chất lượng ảnh tự động với AI thông minh
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-enhance))] hover:bg-[hsl(var(--feature-enhance))]/90 text-white"
                >
                  Thử ngay
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </Link>

            <Link to="/editor" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border border-border hover:shadow-lg transition-all bg-gradient-to-br from-[hsl(var(--feature-mimic))]/10 to-[hsl(var(--feature-mimic))]/5 hover:from-[hsl(var(--feature-mimic))]/15 hover:to-[hsl(var(--feature-mimic))]/10">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-mimic))]/20 group-hover:bg-[hsl(var(--feature-mimic))]/30 transition-colors">
                  <Copy className="w-8 h-8 text-[hsl(var(--feature-mimic))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">Bắt chước phong cách</h3>
                <p className="text-sm text-muted-foreground text-center">
                  Áp dụng phong cách từ ảnh mẫu vào ảnh của bạn
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-mimic))] hover:bg-[hsl(var(--feature-mimic))]/90 text-white"
                >
                  Khám phá
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </Link>

            <Link to="/trends" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border border-border hover:shadow-lg transition-all bg-gradient-to-br from-[hsl(var(--feature-card))]/10 to-[hsl(var(--feature-card))]/5 hover:from-[hsl(var(--feature-card))]/15 hover:to-[hsl(var(--feature-card))]/10">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-card))]/20 group-hover:bg-[hsl(var(--feature-card))]/30 transition-colors">
                  <Sparkles className="w-8 h-8 text-[hsl(var(--feature-card))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">Ảnh thẻ & Trends</h3>
                <p className="text-sm text-muted-foreground text-center">
                  Tạo ảnh thẻ chuyên nghiệp và áp dụng xu hướng hot
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-card))] hover:bg-[hsl(var(--feature-card))]/90 text-white"
                >
                  Xem thêm
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
