import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { AdBanner } from "@/components/AdBanner";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <Hero />
      <AdBanner />
    </div>
  );
};

export default Index;
