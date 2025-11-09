import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { AdBanner } from "@/components/AdBanner";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const Index = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Check if user has any work in progress and redirect to that page
    const hasEditorWork = sessionStorage.getItem('editor_selectedImage') || 
                         sessionStorage.getItem('editor_processedImage');
    const hasRestorationWork = sessionStorage.getItem('restoration_original') || 
                              sessionStorage.getItem('restoration_restored');
    const hasTrendsWork = sessionStorage.getItem('trends_uploadedImage');

    // Priority: Editor > Restoration > Trends (based on most likely to have work)
    if (hasEditorWork) {
      navigate('/editor', { replace: true });
    } else if (hasRestorationWork) {
      navigate('/restoration', { replace: true });
    } else if (hasTrendsWork) {
      navigate('/trends', { replace: true });
    }
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <Hero />
      <AdBanner />
    </div>
  );
};

export default Index;
