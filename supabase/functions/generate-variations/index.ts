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
    const { imageUrl, count = 4, similarity = 'medium', styleModification } = await req.json();

    if (!imageUrl) {
      throw new Error('Image URL is required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log(`Generating ${count} variations with ${similarity} similarity...`);

    // Build prompt based on similarity level
    const similarityInstructions: Record<string, string> = {
      low: 'Create variations that are significantly different while keeping the core concept. Change colors, style, composition, and details substantially.',
      medium: 'Create variations with noticeable differences but maintain the overall feel. Modify colors, adjust details, and vary the style moderately.',
      high: 'Create very similar variations with subtle differences. Keep the same style and composition, only adjust minor details, colors, or lighting.',
    };

    let prompt = `Create a variation of this image. ${similarityInstructions[similarity] || similarityInstructions.medium}`;
    
    if (styleModification) {
      prompt += ` ${styleModification}`;
    }

    // Generate variations in parallel
    const variationPromises = Array.from({ length: count }, async (_, index) => {
      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash-image-preview',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `${prompt} (Variation ${index + 1})`
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: imageUrl
                  }
                }
              ]
            }
          ],
          modalities: ['image', 'text']
        })
      });

      if (!aiResponse.ok) {
        const errorText = await aiResponse.text();
        console.error(`Variation ${index + 1} error:`, aiResponse.status, errorText);
        
        if (aiResponse.status === 429) {
          throw new Error('RATE_LIMIT');
        }
        if (aiResponse.status === 402) {
          throw new Error('PAYMENT_REQUIRED');
        }
        
        throw new Error(`Failed to generate variation ${index + 1}`);
      }

      const aiData = await aiResponse.json();
      const variationImageUrl = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

      if (!variationImageUrl) {
        throw new Error(`No image URL for variation ${index + 1}`);
      }

      return variationImageUrl;
    });

    const variations = await Promise.all(variationPromises);

    console.log(`Successfully generated ${variations.length} variations`);

    return new Response(
      JSON.stringify({ 
        variations,
        count: variations.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in generate-variations:', error);
    
    if (error.message === 'RATE_LIMIT') {
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    if (error.message === 'PAYMENT_REQUIRED') {
      return new Response(
        JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
        { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    return new Response(
      JSON.stringify({
        error: error.message,
        success: false
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
