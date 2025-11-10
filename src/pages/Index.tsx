import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { AdBanner } from "@/components/AdBanner";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";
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
  const [showDialog, setShowDialog] = useState(false);
  const [workInProgress, setWorkInProgress] = useState<{
    type: 'editor' | 'restoration' | 'trends';
    path: string;
  } | null>(null);

  useEffect(() => {
    // Check if user has any work in progress
    const hasEditorWork = sessionStorage.getItem('editor_selected') || 
                         sessionStorage.getItem('editor_processed');
    const hasRestorationWork = sessionStorage.getItem('restoration_original') || 
                              sessionStorage.getItem('restoration_restored');
    const hasTrendsWork = sessionStorage.getItem('trends_uploaded');

    // Priority: Editor > Restoration > Trends (based on most likely to have work)
    if (hasEditorWork) {
      setWorkInProgress({ type: 'editor', path: '/editor' });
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
    sessionStorage.removeItem('editor_selected');
    sessionStorage.removeItem('editor_processed');
    sessionStorage.removeItem('editor_prompt');
    sessionStorage.removeItem('editor_enhance_options');
    sessionStorage.removeItem('editor_face');
    sessionStorage.removeItem('editor_person');
    sessionStorage.removeItem('editor_person_prompt');
    sessionStorage.removeItem('editor_base');
    sessionStorage.removeItem('editor_reference');
    sessionStorage.removeItem('editor_mimic_result');
    sessionStorage.removeItem('editor_mimic_prompt');
    sessionStorage.removeItem('editor_style_intensity');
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
    <div className="min-h-screen bg-background">
      <Header />
      <Hero />
      <AdBanner />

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
