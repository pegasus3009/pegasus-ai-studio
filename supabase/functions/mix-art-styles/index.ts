import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageUrl, styles } = await req.json();
    
    if (!imageUrl || !styles || styles.length === 0) {
      throw new Error('Image URL and styles are required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // Build style mixing prompt
    const styleDescriptions = styles.map((s: any) => {
      const intensity = s.intensity || 50;
      const weight = intensity > 70 ? 'strongly' : intensity > 40 ? 'moderately' : 'subtly';
      return `${weight} apply ${s.name} style (${s.description})`;
    }).join(', ');

    const mixPrompt = `Transform this image by mixing multiple art styles: ${styleDescriptions}. Blend these styles harmoniously while maintaining the original subject and composition.`;

    console.log('Mixing art styles:', styles.map((s: any) => s.name).join(', '));

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: mixPrompt
              },
              {
                type: "image_url",
                image_url: {
                  url: imageUrl
                }
              }
            ]
          }
        ],
        modalities: ["image", "text"]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const mixedImage = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!mixedImage) {
      throw new Error('No mixed image in response');
    }

    return new Response(
      JSON.stringify({ mixedImage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in mix-art-styles function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
