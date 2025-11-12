import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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

    // Translate title and message
    const googleApiKey = Deno.env.get('GOOGLE_TRANSLATE_API_KEY');
    if (!googleApiKey) {
      console.log('Google Translate API key not configured, skipping translation');
      return new Response(
        JSON.stringify({ success: true, translated: false }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Translate title
    const titleResponse = await fetch(
      `https://translation.googleapis.com/language/translate/v2?key=${googleApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: notification.title,
          source: sourceLang,
          target: targetLang,
          format: 'text'
        })
      }
    );

    if (!titleResponse.ok) {
      throw new Error(`Translation API error: ${titleResponse.status}`);
    }

    const titleData = await titleResponse.json();
    const translatedTitle = titleData.data.translations[0].translatedText;

    // Translate message
    const messageResponse = await fetch(
      `https://translation.googleapis.com/language/translate/v2?key=${googleApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          q: notification.message,
          source: sourceLang,
          target: targetLang,
          format: 'text'
        })
      }
    );

    if (!messageResponse.ok) {
      throw new Error(`Translation API error: ${messageResponse.status}`);
    }

    const messageData = await messageResponse.json();
    const translatedMessage = messageData.data.translations[0].translatedText;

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
