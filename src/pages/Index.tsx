import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Footer } from "@/components/Footer";
import { HomepageBanner } from "@/components/HomepageBanner";
import { AdBanner, AdStickyBottom } from "@/components/ads";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { OnboardingTour } from "@/components/OnboardingTour";
import { FeatureProgressTracker } from "@/components/FeatureProgressTracker";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const Index = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user } = useAuth();
  const [showDialog, setShowDialog] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showProgressTracker, setShowProgressTracker] = useState(false);
  const [workInProgress, setWorkInProgress] = useState<{
    type: 'studio' | 'restoration' | 'trends';
    path: string;
  } | null>(null);

  // Check if user needs onboarding tour
  useEffect(() => {
    if (user) {
      const hasSeenTour = localStorage.getItem('onboarding_completed');
      if (!hasSeenTour) {
        // Delay slightly to let the page load
        setTimeout(() => setShowOnboarding(true), 500);
      } else {
        // Show progress tracker for users who completed onboarding
        setShowProgressTracker(true);
      }
    }
  }, [user]);

  useEffect(() => {
    // Check if user has any work in progress
    const hasStudioWork = sessionStorage.getItem('studio_selected') || 
                         sessionStorage.getItem('studio_processed');
    const hasRestorationWork = sessionStorage.getItem('restoration_original') || 
                              sessionStorage.getItem('restoration_restored');
    const hasTrendsWork = sessionStorage.getItem('trends_uploaded');

    // Priority: Studio > Restoration > Trends (based on most likely to have work)
    if (hasStudioWork) {
      setWorkInProgress({ type: 'studio', path: '/studio' });
      setShowDialog(true);
    } else if (hasRestorationWork) {
      setWorkInProgress({ type: 'restoration', path: '/restoration' });
      setShowDialog(true);
    } else if (hasTrendsWork) {
      setWorkInProgress({ type: 'trends', path: '/trends' });
      setShowDialog(true);
    }
  }, []);

  const handleContinue = () => {
    if (workInProgress) {
      navigate(workInProgress.path, { replace: true });
    }
    setShowDialog(false);
  };

  const handleStartNew = () => {
    // Clear all session storage
    sessionStorage.removeItem('studio_selected');
    sessionStorage.removeItem('studio_processed');
    sessionStorage.removeItem('studio_prompt');
    sessionStorage.removeItem('studio_enhance_options');
    sessionStorage.removeItem('studio_face');
    sessionStorage.removeItem('studio_person');
    sessionStorage.removeItem('studio_person_prompt');
    sessionStorage.removeItem('studio_base');
    sessionStorage.removeItem('studio_reference');
    sessionStorage.removeItem('studio_mimic_result');
    sessionStorage.removeItem('studio_mimic_prompt');
    sessionStorage.removeItem('restoration_original');
    sessionStorage.removeItem('restoration_restored');
    sessionStorage.removeItem('restoration_options');
    sessionStorage.removeItem('trends_uploaded');
    
    setShowDialog(false);
    setWorkInProgress(null);
  };

  const getWorkLabel = (type: string) => {
    return t(`home.work_type.${type}`, type);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Onboarding Tour for new users */}
      {showOnboarding && (
        <OnboardingTour onComplete={() => {
          setShowOnboarding(false);
          setShowProgressTracker(true);
        }} />
      )}
      
      {/* Feature Progress Tracker */}
      {showProgressTracker && !showOnboarding && (
        <FeatureProgressTracker compact onClose={() => setShowProgressTracker(false)} />
      )}
      
      <Header />
      {/* Header Ad Banner */}
      <AdBanner position="header" className="mt-16" />
      <main className="flex-1">
        <div className="container mx-auto px-4 py-10">
          <HomepageBanner />
        </div>
        <Hero />
      </main>
      <Footer />
      <AdStickyBottom />

      <AlertDialog open={showDialog} onOpenChange={setShowDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('home.dialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('home.dialog.description')} <strong>{workInProgress && getWorkLabel(workInProgress.type)}</strong>. 
              {t('home.dialog.description_end')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleStartNew}>
              {t('home.dialog.start_new')}
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleContinue}>
              {t('home.dialog.continue')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Index;
