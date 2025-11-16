import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Free Google Translate function using web API
async function translateText(text: string, sourceLang: string, targetLang: string): Promise<string> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
  
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Translation failed: ${response.status}`);
  }
  
  const data = await response.json();
  
  // The response format is: [[[translated_text, original_text, null, null, 0]], null, source_lang]
  if (data && data[0] && Array.isArray(data[0])) {
    return data[0].map((item: any) => item[0]).join('');
  }
  
  throw new Error('Invalid translation response format');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { notificationId } = await req.json();

    if (!notificationId) {
      throw new Error('Notification ID is required');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get the notification
    const { data: notification, error: notifError } = await supabaseClient
      .from('notifications')
      .select('id, title, message')
      .eq('id', notificationId)
      .single();

    if (notifError) throw notifError;

    // Detect language
    const isVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
      notification.title
    );

    const sourceLang = isVietnamese ? 'vi' : 'en';
    const targetLang = isVietnamese ? 'en' : 'vi';

    // Translate title and message using free Google Translate
    const translatedTitle = await translateText(notification.title, sourceLang, targetLang);
    const translatedMessage = await translateText(notification.message, sourceLang, targetLang);

    // Save translations to dynamic_content_translations
    const translations = [
      {
        content_type: 'notification',
        content_id: notificationId,
        field_name: 'title',
        language: targetLang,
        translated_value: translatedTitle
      },
      {
        content_type: 'notification',
        content_id: notificationId,
        field_name: 'message',
        language: targetLang,
        translated_value: translatedMessage
      }
    ];

    // Delete existing translations
    await supabaseClient
      .from('dynamic_content_translations')
      .delete()
      .eq('content_type', 'notification')
      .eq('content_id', notificationId);

    // Insert new translations
    const { error: insertError } = await supabaseClient
      .from('dynamic_content_translations')
      .insert(translations);

    if (insertError) throw insertError;

    return new Response(
      JSON.stringify({ success: true, translated: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Translation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
