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
      analysisData,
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

    if (action === 'analyze') {
      // Step 1: Analyze location using AI
      console.log(`Analyzing location: ${location}`);

      const systemPrompt = language === 'vi' 
        ? "Bạn là chuyên gia về địa lý và văn hóa Việt Nam. Phân tích địa điểm để tạo bản đồ 3D trực quan."
        : "You are a geography and culture expert. Analyze the location for a 3D map visual.";

      const userPrompt = language === 'vi' 
        ? `Phân tích địa điểm: '${location}'${theme ? ` với chủ đề: '${theme}'` : ''}.
Trả về JSON với:
1. 'landscape': Mô tả địa hình (sông ngòi, núi đồi, màu sắc đất).
2. 'landmarks': Danh sách 3-4 địa danh/công trình nổi bật với mô tả kiến trúc ngắn gọn.
3. 'vibe': Bảng màu và không khí tổng thể.
4. 'characters': Gợi ý các nhân vật tí hon phù hợp cho bản đồ.`
        : `Analyze the location: '${location}'${theme ? ` with the theme: '${theme}'` : ''}.
Return a JSON object with:
1. 'landscape': Description of terrain (rivers, mountains, soil color).
2. 'landmarks': List of 3-4 key visual landmarks with short architectural descriptions.
3. 'vibe': The color palette and atmosphere.
4. 'characters': Suggest tiny people figures suitable for the map.`;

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

      // Parse JSON from response
      let analysis;
      try {
        // Try to extract JSON from the response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          analysis = JSON.parse(jsonMatch[0]);
        } else {
          // Fallback: create structure from text
          analysis = {
            landscape: content.substring(0, 200),
            landmarks: [],
            vibe: "Natural colors with local atmosphere",
            characters: "Local people going about daily activities"
          };
        }
      } catch (e) {
        console.error('JSON parse error:', e);
        analysis = {
          landscape: content.substring(0, 200),
          landmarks: [],
          vibe: "Natural colors with local atmosphere",
          characters: "Local people going about daily activities"
        };
      }

      return new Response(
        JSON.stringify({ analysis }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } else if (action === 'generate') {
      // Step 2: Check credits
      const { data: balance } = await supabase.rpc('get_user_credit_balance', { _user_id: user.id });
      if (!balance || balance < 2) {
        return new Response(
          JSON.stringify({ error: 'Insufficient credits' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Step 3: Build the final prompt
      console.log(`Generating map for: ${location}`);

      let landmarksStr = "";
      let landscapeStr = "";
      let vibeStr = "";
      let charactersStr = "";

      if (analysisData) {
        if (analysisData.landmarks && Array.isArray(analysisData.landmarks)) {
          landmarksStr = analysisData.landmarks.map((l: string) => `- ${l}`).join("\n");
        }
        landscapeStr = analysisData.landscape || "";
        vibeStr = analysisData.vibe || "";
        charactersStr = analysisData.characters || "";
      }

      const qualityStr = quality || "HD";

      const fullPrompt = language === 'vi' 
        ? `Tạo bản đồ 3D ${styleName || style} của ${location}.
**Chủ đề:** ${theme || vibeStr || 'Địa phương đặc trưng'}.
**Địa hình:** ${landscapeStr || 'Đặc trưng địa phương'}.
**Các địa danh nổi bật:**
${landmarksStr || '- Các công trình và địa điểm đặc trưng của vùng'}
**Chi tiết nhỏ:** ${charactersStr || 'Người dân địa phương sinh hoạt thường ngày'}. ${extraNotes || ''}
**Kỹ thuật:** ${qualityStr} resolution, cinematic lighting, 3D render style, octane render, ${style}.
**Bố cục:** Toàn cảnh bản đồ, nền sạch hoặc hòa trộn với các vùng lân cận.`
        : `Create a ${styleName || style} 3D map of ${location}.
**Theme:** ${theme || vibeStr || 'Local characteristics'}.
**Terrain:** ${landscapeStr || 'Local terrain features'}.
**Highlight Landmarks:**
${landmarksStr || '- Characteristic buildings and landmarks of the area'}
**Tiny Details:** ${charactersStr || 'Local people going about daily activities'}. ${extraNotes || ''}
**Technical:** ${qualityStr} resolution, cinematic lighting, 3D render style, octane render, ${style}.
**Composition:** Full map view, isolated on a clean background or blending with neighbors.`;

      // Add edit instructions if in edit mode
      let finalPrompt = fullPrompt;
      if (editMode && editPrompt) {
        finalPrompt = `${fullPrompt}\n\n**Important modifications:** ${editPrompt}`;
      }

      console.log('Final prompt:', finalPrompt);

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

      // Step 5: Deduct credits
      await supabase.rpc('deduct_credit', { 
        _user_id: user.id, 
        _amount: 2,
        _reference_id: `fun-map-${Date.now()}`
      });

      // Step 6: Save to history
      const { error: saveError } = await supabase
        .from('generated_fun_maps')
        .insert({
          user_id: user.id,
          location,
          theme: theme || null,
          style: styleName || style,
          quality: quality || 'HD',
          image_url: imageUrl,
          reference_image_url: referenceImage ? 'has_reference' : null, // Don't store base64
          extra_notes: extraNotes || null,
          analysis_data: analysisData || null,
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
