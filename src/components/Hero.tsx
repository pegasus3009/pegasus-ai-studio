import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Wand2, Image, CreditCard, Type, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";

export const Hero = () => {
  const { t, isLoading, language } = useLanguage();
  
  if (isLoading) {
    return (
      <section className="relative pt-32 pb-20 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-hero -z-10" />

        {/* Keep hero background mounted during loading to avoid layout shift culprits */}
        <div
          className="absolute inset-0 -z-10 overflow-hidden pointer-events-none"
          aria-hidden="true"
          style={{
            contain: "strict",
            contentVisibility: "auto",
            containIntrinsicSize: "100vw 100vh",
          }}
        >
          <div
            className="absolute top-1/2 left-1/2 w-[800px] h-[800px]"
            style={{
              backgroundImage: "url(/pegasus-logo.webp)",
              backgroundSize: "800px 800px",
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat",
              opacity: 0.08,
              mixBlendMode: "luminosity",
              contain: "strict",
              transform: "translate(-50%, -50%)",
              willChange: "transform",
            }}
          />
        </div>

        <div className="absolute top-20 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl -z-10" />
        <div className="absolute bottom-20 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl -z-10" />

        <div className="container mx-auto max-w-6xl">
          <div className="text-center space-y-8">
            <div className="animate-pulse space-y-8">
              <div className="space-y-4">
                <div className="h-8 bg-muted rounded w-48 mx-auto" />
                <div className="h-16 bg-muted rounded w-96 mx-auto" />
                <div className="h-6 bg-muted rounded w-64 mx-auto" />
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                <div className="h-12 w-44 bg-muted rounded-md" />
                <div className="h-12 w-44 bg-muted rounded-md" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-12 max-w-7xl mx-auto">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-border/50 bg-muted/10"
                  >
                    <div className="h-16 w-16 rounded-xl bg-muted" />
                    <div className="h-5 w-40 bg-muted rounded" />
                    <div className="h-4 w-56 bg-muted rounded" />
                    <div className="h-9 w-32 bg-muted rounded" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }
  
  return (
    <section className="relative pt-32 pb-20 px-4 overflow-hidden">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-hero -z-10" />
      
      {/* Pegasus Logo Background - fixed dimensions and contain to prevent CLS */}
      <div 
        className="absolute inset-0 -z-10 overflow-hidden pointer-events-none"
        aria-hidden="true"
        style={{ 
          contain: 'strict',
          contentVisibility: 'auto',
          containIntrinsicSize: '100vw 100vh'
        }}
      >
        <div 
          className="absolute top-1/2 left-1/2 w-[800px] h-[800px]"
          style={{ 
            backgroundImage: 'url(/pegasus-logo.webp)',
            backgroundSize: '800px 800px',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            opacity: 0.08,
            mixBlendMode: 'luminosity',
            contain: 'strict',
            transform: 'translate(-50%, -50%)',
            willChange: 'transform'
          }}
        />
      </div>
      
      <div className="absolute top-20 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl -z-10" />
      <div className="absolute bottom-20 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl -z-10" />

      <div className="container mx-auto max-w-6xl">
        <div className="text-center space-y-8 animate-slide-up">

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 backdrop-blur-sm">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-foreground">{t('home.hero.badge')}</span>
          </div>

          {/* Heading */}
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight">
            <span className="bg-gradient-primary bg-clip-text text-transparent">
              {t('home.hero.title')}
            </span>
          </h1>

          {/* Description */}
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            {t('home.hero.description')}
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link to="/studio">
              <Button size="lg" className="bg-gradient-to-r from-[hsl(var(--feature-remix))] to-[hsl(var(--feature-trends))] hover:from-[hsl(var(--feature-remix))]/90 hover:to-[hsl(var(--feature-trends))]/90 text-white shadow-lg hover:shadow-[0_0_32px_hsl(var(--feature-remix)/0.6)] transition-all group">
                {t('home.hero.cta_start')}
                <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            <Link to="/trends">
              <Button size="lg" className="bg-[hsl(var(--feature-trends))] hover:bg-[hsl(var(--feature-trends))]/90 text-white shadow-lg hover:shadow-[0_0_24px_hsl(var(--feature-trends)/0.5)] transition-all group">
                {t('home.hero.cta_explore')}
                <Sparkles className="ml-2 w-4 h-4 group-hover:rotate-12 transition-transform" />
              </Button>
            </Link>
          </div>

          {/* Feature Cards - 6 Blocks */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-12 max-w-7xl mx-auto">
            <Link to="/studio" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-[hsl(var(--feature-remix))]/30 hover:border-[hsl(var(--feature-remix))] hover:shadow-xl transition-all bg-gradient-to-br from-[hsl(var(--feature-remix))]/10 to-[hsl(var(--feature-remix))]/5 hover:from-[hsl(var(--feature-remix))]/20 hover:to-[hsl(var(--feature-remix))]/10 hover:scale-105 animate-fade-in">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-remix))]/20 group-hover:bg-[hsl(var(--feature-remix))]/30 transition-colors group-hover:scale-110">
                  <Sparkles className="w-8 h-8 text-[hsl(var(--feature-remix))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">{t('home.features.studio.title', 'AI Studio')}</h3>
                <p className="text-sm text-muted-foreground text-center line-clamp-2">
                  {t('home.features.studio.description', 'Tạo ảnh chân dung đẹp từ ảnh khuôn mặt')}
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-remix))] hover:bg-[hsl(var(--feature-remix))]/90 text-white shadow-lg hover:shadow-[0_0_24px_hsl(var(--feature-remix)/0.5)]"
                >
                  {t('home.features.get_started')}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </Link>

            <Link to="/studio?tab=restoration" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-[hsl(var(--feature-restoration))]/30 hover:border-[hsl(var(--feature-restoration))] hover:shadow-xl transition-all bg-gradient-to-br from-[hsl(var(--feature-restoration))]/10 to-[hsl(var(--feature-restoration))]/5 hover:from-[hsl(var(--feature-restoration))]/20 hover:to-[hsl(var(--feature-restoration))]/10 hover:scale-105 animate-fade-in">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-restoration))]/20 group-hover:bg-[hsl(var(--feature-restoration))]/30 transition-colors group-hover:scale-110">
                  <Wand2 className="w-8 h-8 text-[hsl(var(--feature-restoration))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">{t('home.features.restoration.title')}</h3>
                <p className="text-sm text-muted-foreground text-center line-clamp-2">
                  {t('home.features.restoration.description')}
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-restoration))] hover:bg-[hsl(var(--feature-restoration))]/90 text-white shadow-lg hover:shadow-[0_0_24px_hsl(var(--feature-restoration)/0.5)]"
                >
                  {t('home.features.get_started')}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </Link>

            <Link to="/trends" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-[hsl(var(--feature-trends))]/30 hover:border-[hsl(var(--feature-trends))] hover:shadow-xl transition-all bg-gradient-to-br from-[hsl(var(--feature-trends))]/10 to-[hsl(var(--feature-trends))]/5 hover:from-[hsl(var(--feature-trends))]/20 hover:to-[hsl(var(--feature-trends))]/10 hover:scale-105 animate-fade-in">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-trends))]/20 group-hover:bg-[hsl(var(--feature-trends))]/30 transition-colors group-hover:scale-110">
                  <Sparkles className="w-8 h-8 text-[hsl(var(--feature-trends))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">{t('home.features.trends.title')}</h3>
                <p className="text-sm text-muted-foreground text-center line-clamp-2">
                  {t('home.features.trends.description')}
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-trends))] hover:bg-[hsl(var(--feature-trends))]/90 text-white shadow-lg hover:shadow-[0_0_24px_hsl(var(--feature-trends)/0.5)]"
                >
                  {t('home.features.get_started')}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </Link>

            <Link to="/studio?tab=id-photo" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-[hsl(var(--feature-id-photo))]/30 hover:border-[hsl(var(--feature-id-photo))] hover:shadow-xl transition-all bg-gradient-to-br from-[hsl(var(--feature-id-photo))]/10 to-[hsl(var(--feature-id-photo))]/5 hover:from-[hsl(var(--feature-id-photo))]/20 hover:to-[hsl(var(--feature-id-photo))]/10 hover:scale-105 animate-fade-in">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-id-photo))]/20 group-hover:bg-[hsl(var(--feature-id-photo))]/30 transition-colors group-hover:scale-110">
                  <Image className="w-8 h-8 text-[hsl(var(--feature-id-photo))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">
                  {t('home.features.id_photo.title', language === 'vi' ? 'Ảnh Thẻ' : 'ID Photo')}
                </h3>
                <p className="text-sm text-muted-foreground text-center line-clamp-2">
                  {t('home.features.id_photo.description', language === 'vi' ? 'Tạo ảnh thẻ chuyên nghiệp với nhiều kích thước và màu nền' : 'Create professional ID photos with multiple sizes and backgrounds')}
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-id-photo))] hover:bg-[hsl(var(--feature-id-photo))]/90 text-white shadow-lg hover:shadow-[0_0_24px_hsl(var(--feature-id-photo)/0.5)]"
                >
                  {t('home.features.get_started')}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </Link>

            <Link to="/studio?tab=generate" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-[hsl(var(--feature-remix))]/30 hover:border-[hsl(var(--feature-remix))] hover:shadow-xl transition-all bg-gradient-to-br from-[hsl(var(--feature-remix))]/10 to-[hsl(var(--feature-remix))]/5 hover:from-[hsl(var(--feature-remix))]/20 hover:to-[hsl(var(--feature-remix))]/10 hover:scale-105 animate-fade-in">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-remix))]/20 group-hover:bg-[hsl(var(--feature-remix))]/30 transition-colors group-hover:scale-110">
                  <Type className="w-8 h-8 text-[hsl(var(--feature-remix))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">
                  {t('home.features.text_to_image.title', language === 'vi' ? 'Tạo ảnh với Prompt' : 'Text to Image')}
                </h3>
                <p className="text-sm text-muted-foreground text-center line-clamp-2">
                  {t('home.features.text_to_image.description', language === 'vi' ? 'Tạo ảnh từ mô tả văn bản với AI' : 'Generate images from text descriptions with AI')}
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-remix))] hover:bg-[hsl(var(--feature-remix))]/90 text-white shadow-lg hover:shadow-[0_0_24px_hsl(var(--feature-remix)/0.5)]"
                >
                  {t('home.features.get_started')}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </Link>

            <Link to="/studio?tab=manga-comic" className="group">
              <div className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-[hsl(var(--feature-trends))]/30 hover:border-[hsl(var(--feature-trends))] hover:shadow-xl transition-all bg-gradient-to-br from-[hsl(var(--feature-trends))]/10 to-[hsl(var(--feature-trends))]/5 hover:from-[hsl(var(--feature-trends))]/20 hover:to-[hsl(var(--feature-trends))]/10 hover:scale-105 animate-fade-in">
                <div className="p-4 rounded-xl bg-[hsl(var(--feature-trends))]/20 group-hover:bg-[hsl(var(--feature-trends))]/30 transition-colors group-hover:scale-110">
                  <BookOpen className="w-8 h-8 text-[hsl(var(--feature-trends))]" />
                </div>
                <h3 className="font-semibold text-lg text-foreground">
                  {t('home.features.manga.title', language === 'vi' ? 'Tạo Comic' : 'Create Comics')}
                </h3>
                <p className="text-sm text-muted-foreground text-center line-clamp-2">
                  {t('home.features.manga.description', language === 'vi' ? 'Tạo truyện tranh với AI' : 'Create manga and comics with AI')}
                </p>
                <Button 
                  size="sm" 
                  className="mt-2 bg-[hsl(var(--feature-trends))] hover:bg-[hsl(var(--feature-trends))]/90 text-white shadow-lg hover:shadow-[0_0_24px_hsl(var(--feature-trends)/0.5)]"
                >
                  {t('home.features.get_started')}
                  <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </Link>

          </div>
        </div>
      </div>
    </section>
  );
};
