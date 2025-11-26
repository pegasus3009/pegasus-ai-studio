import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Free Google Translate function using web API with retry logic
async function translateText(text: string, sourceLang: string, targetLang: string, retries = 3): Promise<string> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
  
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      // Add delay between retries to avoid rate limiting
      if (attempt > 0) {
        await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempt)));
      }
      
      const response = await fetch(url);
      
      if (!response.ok) {
        // If it's a rate limit error (429) or server error (5xx), retry
        if ((response.status === 429 || response.status >= 500) && attempt < retries - 1) {
          console.log(`Translation attempt ${attempt + 1} failed with status ${response.status}, retrying...`);
          continue;
        }
        throw new Error(`Translation failed with status ${response.status}`);
      }
      
      const data = await response.json();
      
      // The response format is: [[[translated_text, original_text, null, null, 0]], null, source_lang]
      if (data && data[0] && Array.isArray(data[0])) {
        return data[0].map((item: any) => item[0]).join('');
      }
      
      throw new Error('Invalid translation response format');
    } catch (error) {
      if (attempt === retries - 1) {
        throw error;
      }
      console.log(`Translation attempt ${attempt + 1} failed:`, error);
    }
  }
  
  throw new Error('Translation failed after all retries');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { provider, sourceLang, targetLang, text } = await req.json();

    if (!text) {
      throw new Error('Text is required');
    }

    let translatedText = '';

    if (provider === 'google' || !provider) {
      // Use free Google Translate web API
      translatedText = await translateText(text, sourceLang, targetLang);
    } else if (provider === 'deepl') {
      const deeplApiKey = Deno.env.get('DEEPL_API_KEY');
      if (!deeplApiKey) {
        throw new Error('DeepL API key not configured');
      }

      const response = await fetch('https://api-free.deepl.com/v2/translate', {
        method: 'POST',
        headers: {
          'Authorization': `DeepL-Auth-Key ${deeplApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: [text],
          source_lang: sourceLang.toUpperCase(),
          target_lang: targetLang.toUpperCase()
        })
      });

      if (!response.ok) {
        throw new Error(`DeepL API error: ${response.status}`);
      }

      const data = await response.json();
      translatedText = data.translations[0].text;
    } else {
      throw new Error('Invalid translation provider');
    }

    return new Response(
      JSON.stringify({ translatedText }),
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
