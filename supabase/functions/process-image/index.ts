import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageUrl, operation, prompt, options } = await req.json();
    console.log('Processing image:', { operation, hasPrompt: !!prompt, options });

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Generate or edit image based on operation
    let aiPrompt = '';
    let content: any[] = [];

    if (operation === 'restore') {
      // Build detailed restoration prompt based on options
      const tasks: string[] = [];
      
      if (options?.colorize) {
        tasks.push('Add realistic natural colors to black and white photos using AI colorization');
      }
      if (options?.smooth) {
        tasks.push('Smooth skin tones and reduce noise while preserving important details');
      }
      if (options?.contrast) {
        tasks.push('Enhance contrast and dynamic range to make the image more vibrant');
      }
      if (options?.sharpen) {
        tasks.push('Increase sharpness and clarity, especially on faces and important subjects');
      }
      if (options?.fixDefects) {
        tasks.push('Automatically detect and repair scratches, tears, stains, fading, and other damage');
      }
      
      // Default comprehensive restoration if no options specified
      if (tasks.length === 0) {
        aiPrompt = `Professional photo restoration: Analyze this old or damaged photo and comprehensively restore it. Remove scratches, tears, dust, stains. Fix fading and color degradation. If black and white, add realistic natural colors. Enhance contrast, sharpness and clarity. Smooth noise while preserving texture. Make faces clear and vibrant. Keep original composition but transform quality to professional modern standard.`;
      } else {
        aiPrompt = `Professional photo restoration with specific tasks: ${tasks.join('. ')}. Keep the original composition and subjects, but apply these enhancements to achieve professional quality.`;
      }
      
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    } else if (operation === 'apply-style') {
      aiPrompt = `Transform this image with the following style: ${prompt}. Maintain the subject but apply the artistic style creatively.`;
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    } else if (operation === 'enhance') {
      aiPrompt = 'Professional photo enhancement: Analyze and enhance this image. Improve lighting balance and exposure. Increase sharpness and clarity. Enhance color vibrancy and saturation. Optimize contrast and dynamic range. Reduce noise while preserving details. Make it look professionally edited with natural results.';
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-image-preview',
        messages: [{ role: 'user', content }],
        modalities: ['image', 'text']
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error('AI processing failed');
    }

    const data = await response.json();
    const processedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!processedImageUrl) {
      throw new Error('No image returned from AI');
    }

    // Save to database
    const { error: dbError } = await supabase
      .from('processed_images')
      .insert({
        user_id: user.id,
        original_url: imageUrl,
        processed_url: processedImageUrl,
        operation_type: operation,
        status: 'completed',
        metadata: { prompt, options }
      });

    if (dbError) {
      console.error('Database error:', dbError);
    }

    console.log('Image processed successfully');
    return new Response(JSON.stringify({ processedImageUrl }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in process-image:', error);
    const errorMessage = error instanceof Error ? error.message : 'Processing failed';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});