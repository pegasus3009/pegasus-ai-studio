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
    const { translations, targetLanguage, sourceLanguage } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    console.log(`Translating ${translations.length} items from ${sourceLanguage} to ${targetLanguage}`);

    // Prepare batch translation request
    const translationPrompt = translations.map((t: any) => 
      `Key: ${t.key}\nEnglish: ${t.value}`
    ).join('\n\n');

    const systemPrompt = targetLanguage === 'vi' 
      ? `You are a professional English to Vietnamese translator specializing in UI/UX content. Translate the following text naturally and contextually. Keep technical terms, brand names, and UI element names unchanged. Return ONLY the translations in this exact format:

Key: [translation_key]
Vietnamese: [translated text]

Rules:
- Maintain the exact same key names
- Translate naturally for Vietnamese users
- Keep placeholders like {name}, {count} unchanged
- Use appropriate Vietnamese tones and grammar
- Make UI text concise and clear`
      : `You are a professional Vietnamese to English translator specializing in UI/UX content. Translate the following text naturally and professionally. Return ONLY the translations in this exact format:

Key: [translation_key]
English: [translated text]

Rules:
- Maintain the exact same key names
- Use natural, native English
- Keep placeholders like {name}, {count} unchanged
- Make UI text concise and clear`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: translationPrompt }
        ],
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      throw new Error(`AI translation failed: ${response.status}`);
    }

    const data = await response.json();
    const translatedText = data.choices[0].message.content;

    console.log('AI Response:', translatedText);

    // Parse AI response
    const translatedItems: any[] = [];
    const lines = translatedText.split('\n');
    let currentKey = '';
    let currentTranslation = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith('Key:')) {
        if (currentKey && currentTranslation) {
          translatedItems.push({
            key: currentKey,
            translation: currentTranslation.trim()
          });
        }
        currentKey = line.replace('Key:', '').trim();
        currentTranslation = '';
      } else if (line.startsWith('Vietnamese:') || line.startsWith('English:')) {
        currentTranslation = line.replace(/^(Vietnamese|English):/, '').trim();
      } else if (currentKey && line) {
        currentTranslation += ' ' + line;
      }
    }

    // Add last item
    if (currentKey && currentTranslation) {
      translatedItems.push({
        key: currentKey,
        translation: currentTranslation.trim()
      });
    }

    console.log(`Successfully translated ${translatedItems.length} items`);

    return new Response(
      JSON.stringify({ translations: translatedItems }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );

  } catch (error) {
    console.error('Translation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );
  }
});
