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
    const { 
      action, 
      location, 
      theme, 
      style, 
      styleName,
      quality, 
      extraNotes, 
      width, 
      height, 
      language,
      customPrompt,
      referenceImage,
      editMode,
      editPrompt
    } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // Get authorization header for user verification
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('Missing Authorization header');
      throw new Error('Authorization required');
    }

    // Extract bearer token
    const accessToken = authHeader.replace('Bearer', '').trim();
    if (!accessToken) {
      console.error('Authorization header present but no bearer token');
      throw new Error('Authorization token missing');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Create service role client for database operations
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Decode JWT to get user id (sub)
    function decodeJwt(token: string): any {
      const parts = token.split('.');
      if (parts.length !== 3) throw new Error('Invalid JWT token');
      const payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const decoded = atob(payload);
      return JSON.parse(decoded);
    }

    let userId: string | null = null;
    try {
      const payload = decodeJwt(accessToken);
      userId = payload.sub || payload.user_id || null;
    } catch (e) {
      console.error('Error decoding JWT:', e);
      throw new Error('Unauthorized');
    }

    if (!userId) {
      console.error('No user id in JWT payload');
      throw new Error('Unauthorized');
    }

    const user = { id: userId } as { id: string };

    console.log('User authenticated from JWT:', user.id);

    if (action === 'build-prompt') {
      // New action: Build detailed prompt for user to review/edit before generating
      console.log(`Building prompt for location: ${location}, theme: ${theme}`);

      const systemPrompt = language === 'vi' 
        ? `Bạn là chuyên gia về địa lý, văn hóa và nghệ thuật. Nhiệm vụ:
1. Phân tích địa điểm được cung cấp
2. Liệt kê các địa danh nổi tiếng theo chủ đề
3. Tạo prompt chi tiết để vẽ bản đồ 3D minh họa

Trả về JSON với format:
{
  "location_info": "Thông tin tổng quan về địa điểm",
  "landmarks": ["Địa danh 1 - mô tả ngắn", "Địa danh 2 - mô tả ngắn", ...],
  "suggested_elements": ["Yếu tố gợi ý 1", "Yếu tố gợi ý 2", ...],
  "final_prompt": "Prompt hoàn chỉnh để tạo ảnh bản đồ 3D"
}`
        : `You are an expert in geography, culture and art. Your task:
1. Analyze the given location
2. List famous landmarks according to the theme
3. Create a detailed prompt for drawing a 3D illustrated map

Return JSON with format:
{
  "location_info": "Overview information about the location",
  "landmarks": ["Landmark 1 - brief description", "Landmark 2 - brief description", ...],
  "suggested_elements": ["Suggested element 1", "Suggested element 2", ...],
  "final_prompt": "Complete prompt to create the 3D map image"
}`;

      // Get style info
      const styleLabel = styleName || style || 'diorama miniature model';
      
      const userPrompt = language === 'vi' 
        ? `Địa điểm: ${location}
Chủ đề: ${theme || 'Tổng hợp'}
Phong cách bản đồ: ${styleLabel}
Chất lượng: ${quality || 'HD'}

Hãy phân tích và tạo prompt chi tiết. Prompt cuối cùng phải mô tả:
- Địa điểm và các địa danh nổi tiếng theo chủ đề đã chọn
- Phong cách nghệ thuật (${styleLabel})
- Các chi tiết kiến trúc, địa hình đặc trưng
- Màu sắc và không khí tổng thể`
        : `Location: ${location}
Theme: ${theme || 'General'}
Map style: ${styleLabel}
Quality: ${quality || 'HD'}

Analyze and create a detailed prompt. The final prompt must describe:
- The location and famous landmarks according to the selected theme
- Art style (${styleLabel})
- Characteristic architectural and terrain details
- Overall colors and atmosphere`;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('AI Gateway error:', response.status, errorText);
        throw new Error(`AI Gateway error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      console.log('AI response for build-prompt:', content?.substring(0, 500));

      // Parse JSON from response
      let promptData;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          promptData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found');
        }
      } catch (e) {
        console.error('JSON parse error, creating fallback:', e);
        // Create fallback prompt
        promptData = {
          location_info: `${location} - ${theme || 'Địa điểm nổi tiếng'}`,
          landmarks: [],
          suggested_elements: [],
          final_prompt: `Create a beautiful ${styleLabel} style 3D miniature map illustration of ${location}. Theme: ${theme || 'famous landmarks'}. Style: detailed miniature model, aerial view, vibrant colors, ${quality || 'HD'} quality.`
        };
      }

      return new Response(
        JSON.stringify({ promptData }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (action === 'generate') {
      // Step 2: Check credits
      const { data: balance } = await supabase.rpc('get_user_credit_balance', { _user_id: user.id });
      console.log('User credit balance:', balance);
      if (!balance || balance < 2) {
        return new Response(
          JSON.stringify({ error: 'Insufficient credits' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Step 3: Deduct credits BEFORE generation
      console.log('Deducting 2 credits for user:', user.id);
      const { data: deductResult, error: deductError } = await supabase.rpc('deduct_credit', { 
        _user_id: user.id, 
        _amount: 2,
        _reference_id: null
      });
      
      if (deductError) {
        console.error('Error deducting credits:', deductError);
        return new Response(
          JSON.stringify({ error: 'Failed to deduct credits' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (deductResult === false) {
        return new Response(
          JSON.stringify({ error: 'Insufficient credits' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      console.log('Credits deducted successfully');

      // Step 4: Build the final prompt - Use custom prompt if provided by user
      console.log(`Generating map for: ${location}`);

      let finalPrompt: string;
      
      if (customPrompt && customPrompt.trim()) {
        // Use the user-edited prompt directly
        finalPrompt = customPrompt;
        console.log('Using custom prompt from user');
      } else {
        // Fallback: Build prompt from parameters
        const themeStr = theme || 'local landmarks and scenery';
        finalPrompt = `Create a beautiful ${styleName || 'diorama'} style 3D miniature map illustration of ${location}.
Theme: ${themeStr}.
Style: ${style}, detailed miniature model, aerial view, vibrant colors, ${quality || 'HD'} quality.
${extraNotes ? `Additional details: ${extraNotes}` : ''}
Make it colorful, detailed, and visually appealing like a toy model or board game map.`;
      }

      // Add edit instructions if in edit mode
      if (editMode && editPrompt) {
        finalPrompt = `${finalPrompt}\n\nModifications: ${editPrompt}`;
      }

      console.log('Final prompt:', finalPrompt.substring(0, 300));

      // Prepare messages for image generation
      const messages: any[] = [];
      
      // If there's a reference image, include it
      if (referenceImage && referenceImage.startsWith('data:image')) {
        console.log('Including reference image in generation');
        messages.push({
          role: "user",
          content: [
            {
              type: "text",
              text: `Use this reference image as a guide for the map layout and features. ${finalPrompt}`
            },
            {
              type: "image_url",
              image_url: {
                url: referenceImage
              }
            }
          ]
        });
      } else {
        messages.push({
          role: "user",
          content: finalPrompt
        });
      }

      // Step 4: Generate image
      const imageResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash-image-preview",
          messages,
          modalities: ["image", "text"]
        })
      });

      if (!imageResponse.ok) {
        const errorText = await imageResponse.text();
        console.error('Image generation error:', imageResponse.status, errorText);
        
        if (imageResponse.status === 429) {
          return new Response(
            JSON.stringify({ error: 'Rate limit exceeded' }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (imageResponse.status === 402) {
          return new Response(
            JSON.stringify({ error: 'Payment required' }),
            { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        throw new Error(`Image generation failed: ${imageResponse.status}`);
      }

      const imageData = await imageResponse.json();
      console.log('AI Gateway response structure:', JSON.stringify({
        hasChoices: !!imageData.choices,
        choicesLength: imageData.choices?.length,
        hasMessage: !!imageData.choices?.[0]?.message,
        hasImages: !!imageData.choices?.[0]?.message?.images,
        imagesLength: imageData.choices?.[0]?.message?.images?.length,
        messageContent: imageData.choices?.[0]?.message?.content?.substring?.(0, 200) || 'N/A'
      }));
      
      const imageUrl = imageData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

      if (!imageUrl) {
        console.error('No image in response. Full response:', JSON.stringify(imageData).substring(0, 1000));
        // Check if there's a text response explaining why no image was generated
        const textContent = imageData.choices?.[0]?.message?.content;
        if (textContent) {
          console.log('AI text response:', textContent.substring(0, 500));
        }
        throw new Error('No image generated - AI may have filtered the request or encountered an issue');
      }

      // Step 5: Save to history (credits already deducted)
      const { error: saveError } = await supabase
        .from('generated_fun_maps')
        .insert({
          user_id: user.id,
          location,
          theme: theme || null,
          style: styleName || style,
          quality: quality || 'HD',
          image_url: imageUrl,
          reference_image_url: referenceImage ? 'has_reference' : null,
          extra_notes: customPrompt || extraNotes || null,
          analysis_data: null,
          credits_used: 2
        });

      if (saveError) {
        console.error('Error saving to history:', saveError);
        // Don't fail the request, just log the error
      }

      return new Response(
        JSON.stringify({ imageUrl }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in generate-fun-map:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
