import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';

type Language = 'vi' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, fallback?: string) => string;
  tDynamic: (contentType: string, contentId: string, field: string, fallback: string) => string;
  translations: Record<string, string>;
  dynamicTranslations: Record<string, string>;
  isLoading: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const detectBrowserLanguage = (): Language => {
  // Get browser language preference
  const browserLang = navigator.language || (navigator as any).userLanguage;
  const langCode = browserLang.toLowerCase().split('-')[0];
  
  // If browser is set to Vietnamese, use Vietnamese
  if (langCode === 'vi') {
    return 'vi';
  }
  
  // Otherwise default to English
  return 'en';
};

const detectLanguageFromIP = async (): Promise<Language> => {
  try {
    // Try to detect country from IP using free geolocation API
    const response = await fetch('https://ipapi.co/json/', {
      signal: AbortSignal.timeout(3000) // 3 second timeout
    });
    
    if (response.ok) {
      const data = await response.json();
      // If Vietnam, use Vietnamese, otherwise use English
      return data.country_code === 'VN' ? 'vi' : 'en';
    }
  } catch (error) {
    console.log('Could not detect location from IP');
  }
  
  // Fallback to browser language if IP detection fails
  return detectBrowserLanguage();
};

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('language');
    return (saved === 'vi' || saved === 'en') ? saved : 'vi';
  });
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [dynamicTranslations, setDynamicTranslations] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [hasAutoDetected, setHasAutoDetected] = useState(false);

  // Auto-detect language on first visit
  useEffect(() => {
    const autoDetectLanguage = async () => {
      const saved = localStorage.getItem('language');
      
      // Only auto-detect if no language preference is saved
      if (!saved && !hasAutoDetected) {
        setHasAutoDetected(true);
        
        // First try browser language (instant)
        const browserLang = detectBrowserLanguage();
        
        // Then try IP-based detection (async, will override if different)
        const detectedLang = await detectLanguageFromIP();
        
        setLanguageState(detectedLang);
        localStorage.setItem('language', detectedLang);
        console.log(`Auto-detected language: ${detectedLang} (browser: ${browserLang})`);
      }
    };

    autoDetectLanguage();
  }, [hasAutoDetected]);

  useEffect(() => {
    loadTranslations();
    loadDynamicTranslations();
  }, [language]);

  const loadTranslations = async () => {
    try {
      const { data, error } = await supabase
        .from('translations')
        .select('translation_key, translation_value')
        .eq('language', language);

      if (error) throw error;

      const translationMap: Record<string, string> = {};
      data?.forEach(item => {
        translationMap[item.translation_key] = item.translation_value;
      });
      setTranslations(translationMap);
    } catch (error) {
      console.error('Error loading translations:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadDynamicTranslations = async () => {
    try {
      const { data, error } = await supabase
        .from('dynamic_content_translations')
        .select('content_type, content_id, field_name, translated_value')
        .eq('language', language);

      if (error) throw error;

      const dynamicMap: Record<string, string> = {};
      data?.forEach(item => {
        const key = `${item.content_type}_${item.content_id}_${item.field_name}`;
        dynamicMap[key] = item.translated_value;
      });
      setDynamicTranslations(dynamicMap);
    } catch (error) {
      console.error('Error loading dynamic translations:', error);
    }
  };

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('language', lang);
  };

  const t = (key: string, fallback?: string): string => {
    return translations[key] || fallback || key;
  };

  const tDynamic = (contentType: string, contentId: string, field: string, fallback: string): string => {
    const key = `${contentType}_${contentId}_${field}`;
    return dynamicTranslations[key] || fallback;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, tDynamic, translations, dynamicTranslations, isLoading }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};