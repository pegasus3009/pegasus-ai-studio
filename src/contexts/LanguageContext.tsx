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

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('language');
    return (saved === 'vi' || saved === 'en') ? saved : 'vi';
  });
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [dynamicTranslations, setDynamicTranslations] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);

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