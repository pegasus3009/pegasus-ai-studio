import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { baseImage, stylePreset, styleDescription, prompt: textPrompt, width = 1024, height = 1024 } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Mode 1: Text-to-image generation (for manga panel creation)
    if (textPrompt && !baseImage) {
      console.log('Generating image from text prompt using Nano Banana 3 Pro:', textPrompt);

      // Try with google/gemini-3-pro-image-preview first (higher quality)
      let modelUsed = 'google/gemini-3-pro-image-preview';
      let response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelUsed,
          messages: [
            {
              role: 'user',
              content: textPrompt
            }
          ],
          modalities: ['image', 'text']
        })
      });

      // If country restriction or error, fallback to gemini-2.5-flash-image-preview
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Primary model error:', response.status, errorText);
        
        // Handle rate limits and payment errors without fallback
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (response.status === 402) {
          return new Response(
            JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
            { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Check for country restriction - try fallback model
        if (errorText.includes('not available in your country') || response.status === 451) {
          console.log('Country restriction detected, falling back to gemini-2.5-flash-image-preview');
          modelUsed = 'google/gemini-2.5-flash-image-preview';
          
          response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: modelUsed,
              messages: [
                {
                  role: 'user',
                  content: textPrompt
                }
              ],
              modalities: ['image', 'text']
            })
          });

          if (!response.ok) {
            const fallbackErrorText = await response.text();
            console.error('Fallback model error:', response.status, fallbackErrorText);
            
            if (response.status === 429) {
              return new Response(
                JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
                { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
            if (response.status === 402) {
              return new Response(
                JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
                { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }

            return new Response(
              JSON.stringify({ 
                error: 'Image generation is not available in your region. Please try using a VPN or contact support.' 
              }),
              { status: 451, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        } else {
          throw new Error(`AI gateway error: ${response.status} ${errorText}`);
        }
      }

      const data = await response.json();
      const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

      if (!imageUrl) {
        throw new Error('No image URL in AI response');
      }

      console.log(`Image generated successfully using ${modelUsed}`);

      return new Response(
        JSON.stringify({ 
          imageUrl,
          modelUsed,
          message: modelUsed === 'google/gemini-2.5-flash-image-preview' 
            ? 'Using standard quality model due to regional restrictions' 
            : 'Using high quality Nano Banana 3 Pro model'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Mode 2: Image-to-image style transfer (existing functionality)
    if (!baseImage) {
      return new Response(
        JSON.stringify({ error: 'Base image or text prompt is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Construct style prompt based on preset
    let stylePrompt = styleDescription || '';
    if (stylePreset) {
      const styleDescriptions: Record<string, string> = {
        'van-gogh': 'impressionist style with bold brush strokes, vivid colors, and swirling patterns like Van Gogh',
        'anime': 'Japanese anime art style with clean lines, vibrant colors, and expressive features',
        'watercolor': 'soft watercolor painting style with flowing colors and gentle brush strokes',
        'oil-painting': 'classic oil painting with rich textures and deep colors',
        'sketch': 'pencil sketch style with cross-hatching and shading',
        'pop-art': 'pop art style with bold colors, high contrast, and graphic elements',
        'cyberpunk': 'cyberpunk style with neon colors, futuristic elements, and urban atmosphere',
        'vintage': 'vintage photo style with faded colors, film grain, and nostalgic feel'
      };
      stylePrompt = styleDescriptions[stylePreset] || stylePrompt;
    }

    const prompt = `Transform this image into a ${stylePrompt}. Create a quick preview version. Keep the composition similar but apply the artistic style clearly. Make it visually appealing as a thumbnail preview.`;

    console.log('Generating preview with prompt:', prompt);

    // Call Lovable AI for fast preview generation using gemini-2.5-flash-lite for speed
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-lite',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: prompt
              },
              {
                type: 'image_url',
                image_url: {
                  url: baseImage
                }
              }
            ]
          }
        ],
        modalities: ['image', 'text']
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Check for country restriction error
      if (errorText.includes('not available in your country')) {
        return new Response(
          JSON.stringify({ error: 'Style preview generation is not available in your region. You can still apply styles directly without preview.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const previewImage = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!previewImage) {
      throw new Error('No preview image generated');
    }

    console.log('Preview generated successfully');

    return new Response(
      JSON.stringify({ previewImage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-style-preview:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
