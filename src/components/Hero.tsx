import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Wand2, Image } from "lucide-react";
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

          {/* Feature Icons */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-12 max-w-4xl mx-auto">
            <div className="flex flex-col items-center gap-3 p-6 rounded-2xl bg-gradient-card border border-border hover:shadow-md transition-shadow">
              <div className="p-3 rounded-xl bg-primary/10">
                <Wand2 className="w-6 h-6 text-primary" />
              </div>
              <h3 className="font-semibold text-foreground">Photo Restoration</h3>
              <p className="text-sm text-muted-foreground text-center">
                Bring old photos back to life with AI-powered restoration
              </p>
            </div>

            <div className="flex flex-col items-center gap-3 p-6 rounded-2xl bg-gradient-card border border-border hover:shadow-md transition-shadow">
              <div className="p-3 rounded-xl bg-accent/10">
                <Image className="w-6 h-6 text-accent" />
              </div>
              <h3 className="font-semibold text-foreground">Smart Editing</h3>
              <p className="text-sm text-muted-foreground text-center">
                Professional editing tools with intelligent AI assistance
              </p>
            </div>

            <div className="flex flex-col items-center gap-3 p-6 rounded-2xl bg-gradient-card border border-border hover:shadow-md transition-shadow">
              <div className="p-3 rounded-xl bg-cta/10">
                <Sparkles className="w-6 h-6 text-cta" />
              </div>
              <h3 className="font-semibold text-foreground">Trend Library</h3>
              <p className="text-sm text-muted-foreground text-center">
                Apply trending styles and effects to your photos instantly
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
