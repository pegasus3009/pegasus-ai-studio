import { supabase } from "@/integrations/supabase/client";

/**
 * Bilingual Translation Utilities
 * 
 * This module provides utilities for automatic bilingual translation (Vietnamese ⟷ English)
 * for all user-generated content in the application.
 * 
 * USAGE PATTERN FOR NEW FEATURES:
 * 1. When creating user content, call saveBilingualTranslations() after inserting to DB
 * 2. When displaying content, use tDynamic() from useLanguage() hook
 * 3. Content types already supported: trend_template, creative_style
 * 
 * Example:
 * ```
 * // After creating content in database:
 * const { data } = await supabase.from('my_table').insert({...}).select('id').single();
 * await saveBilingualTranslations('my_content_type', data.id, {
 *   title: userInput.title,
 *   description: userInput.description
 * });
 * 
 * // When displaying:
 * const { tDynamic } = useLanguage();
 * <h1>{tDynamic('my_content_type', item.id, 'title', item.title)}</h1>
 * ```
 */

/**
 * Detects if text is Vietnamese or English
 */
export const detectLanguage = (text: string): 'vi' | 'en' => {
  const vietnameseChars = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  return vietnameseChars.test(text) ? 'vi' : 'en';
};

/**
 * Translates text using the translate-content edge function
 */
export const translateText = async (
  text: string,
  sourceLang: 'vi' | 'en',
  targetLang: 'vi' | 'en'
): Promise<string> => {
  try {
    const { data, error } = await supabase.functions.invoke('translate-content', {
      body: {
        text,
        sourceLang,
        targetLang,
        provider: 'google'
      }
    });

    if (error) throw error;
    return data.translatedText;
  } catch (error) {
    console.error('Translation error:', error);
    return text; // Fallback to original
  }
};

/**
 * Saves bilingual translations to dynamic_content_translations table
 * Automatically detects source language and translates to the other language
 */
export const saveBilingualTranslation = async (
  contentType: string,
  contentId: string,
  field: string,
  originalText: string
): Promise<void> => {
  const sourceLang = detectLanguage(originalText);
  const targetLang = sourceLang === 'vi' ? 'en' : 'vi';

  // Translate to the other language
  const translatedText = await translateText(originalText, sourceLang, targetLang);

  // Delete existing translations for this field
  await supabase
    .from('dynamic_content_translations')
    .delete()
    .eq('content_type', contentType)
    .eq('content_id', contentId)
    .eq('field_name', field);

  // Insert the translation
  await supabase
    .from('dynamic_content_translations')
    .insert({
      content_type: contentType,
      content_id: contentId,
      field_name: field,
      language: targetLang,
      translated_value: translatedText
    });
};

/**
 * Saves multiple bilingual translations for a single content item
 * Usage: saveBilingualTranslations('trend_template', trendId, { title: 'My Title', description: 'My Desc' })
 */
export const saveBilingualTranslations = async (
  contentType: string,
  contentId: string,
  fields: Record<string, string>
): Promise<void> => {
  // Process translations sequentially with delay to avoid rate limiting
  const entries = Object.entries(fields).filter(([_, value]) => value && value.trim());
  
  for (const [field, value] of entries) {
    try {
      await saveBilingualTranslation(contentType, contentId, field, value);
      // Add small delay between requests to avoid overwhelming the API
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`Failed to translate field ${field}:`, error);
      // Continue with other fields even if one fails
    }
  }
};
