import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Parse request body with error handling
    let requestBody;
    try {
      requestBody = await req.json();
    } catch (parseError) {
      console.error('Failed to parse request body:', parseError);
      return new Response(
        JSON.stringify({ error: 'Yêu cầu không hợp lệ. Vui lòng thử lại.' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { imageUrl, operation, prompt, options, referenceImage } = requestBody;
    console.log('Processing image:', { 
      operation, 
      hasPrompt: !!prompt, 
      options, 
      hasReference: !!referenceImage, 
      intensity: options?.intensity, 
      blendStyles: options?.blendStyles 
    });

    // Validate required fields
    if (!imageUrl || !operation) {
      console.error('Missing required fields:', { hasImageUrl: !!imageUrl, hasOperation: !!operation });
      return new Response(
        JSON.stringify({ error: 'Thiếu thông tin bắt buộc. Vui lòng thử lại.' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check API key
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      console.error('LOVABLE_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Dịch vụ chưa được cấu hình. Vui lòng liên hệ quản trị viên.' }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check authorization
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('Missing authorization header');
      return new Response(
        JSON.stringify({ error: 'Bạn cần đăng nhập để sử dụng chức năng này.' }), 
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Create Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Get user with error handling
    let user;
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        console.error('Failed to get user:', userError);
        return new Response(
          JSON.stringify({ error: 'Không thể xác thực người dùng. Vui lòng đăng nhập lại.' }), 
          {
            status: 401,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      user = userData.user;
    } catch (authError) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Lỗi xác thực. Vui lòng đăng nhập lại.' }), 
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check user subscription and quota
    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('plan, status')
      .eq('user_id', user.id)
      .single();

    const isPremium = subscription?.plan !== 'free' && subscription?.status === 'active';
    
    // Check daily quota for free users including extra quota
    if (!isPremium) {
      const { data: usageResult } = await supabase
        .rpc('get_daily_usage', { _user_id: user.id });
      
      const currentUsage = usageResult || 0;
      const dailyLimit = 5;
      
      // Check extra quota
      const { data: dailyUsageData } = await supabase
        .from('daily_usage')
        .select('extra_quota')
        .eq('user_id', user.id)
        .eq('usage_date', new Date().toISOString().split('T')[0])
        .single();
      
      const extraQuota = dailyUsageData?.extra_quota || 0;
      const totalAvailable = dailyLimit + extraQuota;
      
      if (currentUsage >= totalAvailable) {
        return new Response(
          JSON.stringify({ 
            error: `Đã hết quota hôm nay. Hãy mua thêm quota hoặc nâng cấp Premium!`,
            remainingQuota: 0,
            dailyLimit,
            extraQuota: 0
          }), 
          {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    }

    // Generate or edit image based on operation
    let aiPrompt = '';
    let content: any[] = [];

    if (operation === 'restore') {
      // Build detailed restoration prompt based on options
      const tasks: string[] = [];
      
      if (options?.colorize) {
        tasks.push('Intelligently colorize black and white photos with historically accurate and natural colors. Analyze the era, clothing, and context to choose realistic skin tones, fabric colors, and environmental hues. Make colors look authentic, not oversaturated or artificial');
      }
      if (options?.smooth) {
        tasks.push('Smooth skin tones and reduce noise while preserving important facial features, textures, and details. Use advanced denoising that maintains sharpness');
      }
      if (options?.contrast) {
        tasks.push('Enhance contrast and dynamic range intelligently. Balance highlights and shadows to reveal hidden details while avoiding blown-out areas');
      }
      if (options?.sharpen) {
        tasks.push('Increase sharpness and clarity using smart sharpening. Focus especially on faces, eyes, and important subjects while avoiding over-sharpening artifacts');
      }
      if (options?.fixDefects) {
        tasks.push('Use AI inpainting to automatically detect and seamlessly repair scratches, tears, stains, fading, creases, spots, and other physical damage. Fill missing areas naturally');
      }
      if (options?.fixBackground) {
        tasks.push('Restore and enhance the background. Remove distracting elements, fix damaged background areas, clean up noise and artifacts, and make the background complement the main subject naturally');
      }
      if (options?.enhanceContext) {
        tasks.push('Enhance the environmental context and atmosphere. Improve lighting consistency, adjust depth of field naturally, enhance spatial relationships, and make the overall scene more cohesive and professional');
      }
      
      // Default comprehensive restoration if no options specified
      if (tasks.length === 0) {
        aiPrompt = `Professional photo restoration: Analyze this old or damaged photo and comprehensively restore it. Remove scratches, tears, dust, stains. Fix fading and color degradation. If black and white, add realistic natural colors using historical context. Enhance contrast, sharpness and clarity. Smooth noise while preserving texture. Make faces clear and vibrant. Restore background naturally. Keep original composition but transform quality to professional modern standard.`;
      } else {
        aiPrompt = `Professional photo restoration with specific enhancements: ${tasks.join('. ')}. Maintain the original composition, subjects, and historical accuracy. Apply these improvements to achieve professional quality with natural, authentic results.`;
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
      // Build enhance prompt based on custom prompt and options
      let enhancePrompt = '';
      
      if (prompt) {
        // User provided custom instructions
        enhancePrompt = `Professional photo enhancement with custom instructions: ${prompt}. `;
      } else {
        // Default enhancement
        enhancePrompt = 'Professional photo enhancement: Analyze and enhance this image. Improve lighting balance and exposure. Increase sharpness and clarity. Enhance color vibrancy and saturation. Optimize contrast and dynamic range. Reduce noise while preserving details. ';
      }

      // Add advanced options
      if (options?.preserveFace) {
        enhancePrompt += 'CRITICAL: Preserve all original facial features exactly as they are - skin tone, facial structure, eyes, nose, mouth, and overall appearance must remain completely unchanged. Only enhance lighting and quality around the face without altering any facial characteristics. ';
      }

      if (options?.replaceFace && options?.faceImage) {
        enhancePrompt += 'Replace the main subject\'s face with the face from the reference image provided. Match skin tone, lighting, and blend seamlessly while maintaining natural proportions and the original photo\'s style. ';
        content = [
          { type: 'text', text: enhancePrompt },
          { type: 'image_url', image_url: { url: imageUrl } },
          { type: 'image_url', image_url: { url: options.faceImage } }
        ];
      } else if (options?.addPerson) {
        if (options?.personImage) {
          enhancePrompt += 'Add the person from the reference image into this scene. Place them naturally in the composition with proper lighting, shadows, perspective, and depth to make them look like they were originally part of the photo. ';
          content = [
            { type: 'text', text: enhancePrompt },
            { type: 'image_url', image_url: { url: imageUrl } },
            { type: 'image_url', image_url: { url: options.personImage } }
          ];
        } else if (options?.personPrompt) {
          enhancePrompt += `Add a person to this scene based on the following description: ${options.personPrompt}. Integrate them naturally with proper lighting, shadows, perspective, and make them look like they belong in the original photo. `;
          content = [
            { type: 'text', text: enhancePrompt },
            { type: 'image_url', image_url: { url: imageUrl } }
          ];
        }
      }

      // Default content if no special options
      if (!content.length) {
        enhancePrompt += 'Make it look professionally edited with natural, authentic results.';
        content = [
          { type: 'text', text: enhancePrompt },
          { type: 'image_url', image_url: { url: imageUrl } }
        ];
      }
      
      aiPrompt = enhancePrompt;
    } else if (operation === 'mimic-style' || operation === 'copy-style') {
      // Enhanced Style Transfer with detailed analysis
      let stylePrompt = `You are an expert in artistic style transfer. Follow these steps carefully:

STEP 1 - ANALYZE REFERENCE IMAGE (Second Image):
Carefully examine and identify these specific characteristics:
- Color scheme: dominant colors, color temperature (warm/cool), saturation levels, color harmony
- Lighting: direction, intensity, shadows, highlights, ambient light, contrast levels
- Texture: surface details, grain, smoothness, roughness, material qualities
- Artistic technique: painting style, brush strokes, digital effects, filters, artistic medium
- Mood & atmosphere: emotional tone, energy level, dramatic vs subtle
- Composition style: framing, focal points, depth of field, perspective
- Post-processing: filters, color grading, vintage effects, modern digital treatments

STEP 2 - PRESERVE BASE IMAGE (First Image):
Keep these elements EXACTLY as they are:
- Main subject and all objects
- Overall composition and layout
- Physical structure and shapes
- Spatial relationships between elements
- Fundamental content and meaning

STEP 3 - APPLY STYLE TRANSFORMATION:
Transform the FIRST image by applying the exact visual style from the SECOND (reference) image:
- Replace the color palette with the reference's colors while keeping objects recognizable
- Match the lighting quality, direction, and atmosphere
- Apply the same texture and surface treatment
- Recreate the artistic technique and brushwork/effects
- Replicate the mood and emotional tone
- Use the same post-processing effects and color grading

CRITICAL RULES:
- The FIRST image is the base content to transform
- The SECOND image is the style reference to copy from
- DO NOT change the subject or content of the first image
- DO change the visual appearance to match the style of the second image
- Result should look like: "first image's content painted/photographed in second image's style"`;
      
      // Add custom prompt if provided
      if (prompt) {
        stylePrompt += `\n\nADDITIONAL USER INSTRUCTIONS: ${prompt}`;
      }

      // Add intensity control
      const intensity = options?.intensity || 100;
      if (intensity < 100) {
        stylePrompt += `\n\nSTYLE INTENSITY: Apply style at ${intensity}% strength. Blend ${intensity}% of reference style with ${100 - intensity}% of original appearance for a subtle transformation.`;
      }

      // Handle blend multiple styles
      if (options?.blendStyles && Array.isArray(options.blendStyles) && options.blendStyles.length > 1) {
        const stylesDesc = options.blendStyles.map((s: any) => `${s.name} (${s.weight}%)`).join(', ');
        stylePrompt += `\n\nMULTIPLE STYLE BLENDING: Harmoniously combine these styles: ${stylesDesc}. Weight each style's characteristics according to the percentages.`;
      }
      
      stylePrompt += `\n\nProduce a seamless, natural-looking result that perfectly captures the reference style while maintaining the base content.`;
      
      content = [
        { type: 'text', text: stylePrompt },
        { type: 'image_url', image_url: { url: imageUrl } },
        { type: 'image_url', image_url: { url: referenceImage } }
      ];
      
      aiPrompt = stylePrompt;
    } else if (operation === 'trend') {
      // Trend styles from Trends page
      aiPrompt = prompt || 'Apply a trendy style transformation to this image';
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    } else if (operation === 'detect-gender') {
      // Gender detection for ID photos
      aiPrompt = 'Analyze this image and determine the gender of the person. Respond with only one word: either "male" or "female".';
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    } else if (operation === 'analyze-style') {
      // Analyze image and generate style prompt
      aiPrompt = 'Analyze this image in detail and create a comprehensive AI prompt that describes its visual style, mood, colors, lighting, composition, and artistic elements. The prompt should be suitable for recreating a similar style on other images. Be specific and detailed.';
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    }

    // Add timeout for AI request (60 seconds)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    // Call AI with proper error handling
    let response;
    try {
      response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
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
        signal: controller.signal
      });
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      console.error('AI fetch error:', fetchError);
      
      if (fetchError.name === 'AbortError') {
        console.error('AI request timeout after 60 seconds');
        return new Response(
          JSON.stringify({ 
            error: 'Xử lý ảnh quá lâu (timeout 60s). Vui lòng thử lại với ảnh nhỏ hơn hoặc đơn giản hơn.' 
          }), 
          {
            status: 504,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (fetchError.message?.includes('network') || fetchError.message?.includes('connection')) {
        return new Response(
          JSON.stringify({ 
            error: 'Lỗi kết nối mạng. Vui lòng kiểm tra kết nối internet và thử lại.' 
          }), 
          {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      return new Response(
        JSON.stringify({ 
          error: 'Không thể kết nối đến AI. Vui lòng thử lại sau.' 
        }), 
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    clearTimeout(timeoutId);

    // Handle AI response errors
    if (!response.ok) {
      const status = response.status;
      let errorText = '';
      try {
        errorText = await response.text();
      } catch (e) {
        console.error('Failed to read error response:', e);
      }
      
      console.error('AI gateway error:', status, errorText);
      
      if (status === 429) {
        return new Response(
          JSON.stringify({ 
            error: 'Đã vượt quá giới hạn AI. Vui lòng thử lại sau 1-2 phút.' 
          }), 
          {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (status === 402) {
        return new Response(
          JSON.stringify({ 
            error: 'Hết credit AI. Vui lòng nâng cấp gói Premium hoặc mua thêm credit.' 
          }), 
          {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (status === 503 || status === 504) {
        return new Response(
          JSON.stringify({ 
            error: 'Dịch vụ AI tạm thời quá tải hoặc bảo trì. Vui lòng thử lại sau vài phút.' 
          }), 
          {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (status === 400) {
        return new Response(
          JSON.stringify({ 
            error: 'Yêu cầu không hợp lệ. Vui lòng thử với ảnh khác hoặc mô tả khác.' 
          }), 
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      // Generic error for other status codes
      return new Response(
        JSON.stringify({ 
          error: `AI xử lý thất bại (mã lỗi: ${status}). Vui lòng thử lại sau.` 
        }), 
        {
          status: status >= 500 ? 503 : status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Parse AI response with error handling
    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      return new Response(
        JSON.stringify({ 
          error: 'Lỗi xử lý phản hồi từ AI. Vui lòng thử lại.' 
        }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    // Handle different response types based on operation
    if (operation === 'detect-gender') {
      // Extract text response for gender detection
      const genderText = data.choices?.[0]?.message?.content?.toLowerCase().trim();
      const gender = genderText?.includes('female') ? 'female' : 'male';
      
      console.log('Gender detected:', gender);
      return new Response(
        JSON.stringify({ 
          gender,
          remainingQuota: isPremium ? null : null,
          isPremium
        }), 
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (operation === 'analyze-style') {
      // Extract text response for style analysis
      const stylePrompt = data.choices?.[0]?.message?.content?.trim() || '';
      
      console.log('Style prompt generated:', stylePrompt);
      return new Response(
        JSON.stringify({ 
          prompt: stylePrompt,
          remainingQuota: isPremium ? null : null,
          isPremium
        }), 
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    // For image processing operations
    const processedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!processedImageUrl) {
      console.error('No image in AI response:', JSON.stringify(data));
      return new Response(
        JSON.stringify({ 
          error: 'AI không trả về ảnh. Vui lòng thử lại với ảnh khác hoặc mô tả khác.' 
        }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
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

    // Increment usage for free users and deduct from extra quota if needed
    let remainingQuota = null;
    let extraQuotaUsed = 0;
    if (!isPremium) {
      const dailyLimit = 5;
      const { data: currentUsage } = await supabase
        .rpc('get_daily_usage', { _user_id: user.id });
      
      // If over daily limit, deduct from extra quota first
      if ((currentUsage || 0) >= dailyLimit) {
        const { data: dailyUsageData } = await supabase
          .from('daily_usage')
          .select('extra_quota')
          .eq('user_id', user.id)
          .eq('usage_date', new Date().toISOString().split('T')[0])
          .single();
        
        const extraQuota = dailyUsageData?.extra_quota || 0;
        if (extraQuota > 0) {
          await supabase
            .from('daily_usage')
            .update({ extra_quota: extraQuota - 1 })
            .eq('user_id', user.id)
            .eq('usage_date', new Date().toISOString().split('T')[0]);
          extraQuotaUsed = 1;
        }
      }
      
      const { data: newUsage } = await supabase
        .rpc('increment_daily_usage', { _user_id: user.id });
      
      const { data: dailyUsageData } = await supabase
        .from('daily_usage')
        .select('extra_quota')
        .eq('user_id', user.id)
        .eq('usage_date', new Date().toISOString().split('T')[0])
        .single();
      
      const extraQuota = dailyUsageData?.extra_quota || 0;
      const totalRemaining = Math.max(0, dailyLimit - (newUsage || 0)) + extraQuota;
      remainingQuota = totalRemaining;
    }

    console.log('Image processed successfully');
    return new Response(
      JSON.stringify({ 
        processedImageUrl,
        remainingQuota: isPremium ? null : remainingQuota,
        isPremium
      }), 
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    // Catch-all error handler
    console.error('Unexpected error in process-image:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    
    const errorMessage = error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định';
    
    // Check for specific error types
    if (errorMessage.includes('quota') || errorMessage.includes('limit')) {
      return new Response(
        JSON.stringify({ 
          error: 'Đã hết quota. Vui lòng mua thêm credit hoặc nâng cấp Premium.' 
        }), 
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    if (errorMessage.includes('timeout') || errorMessage.includes('time out')) {
      return new Response(
        JSON.stringify({ 
          error: 'Xử lý ảnh mất quá nhiều thời gian. Vui lòng thử lại với ảnh nhỏ hơn.' 
        }), 
        {
          status: 504,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    if (errorMessage.includes('network') || errorMessage.includes('connection')) {
      return new Response(
        JSON.stringify({ 
          error: 'Lỗi kết nối. Vui lòng kiểm tra internet và thử lại.' 
        }), 
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    // Generic error message
    return new Response(
      JSON.stringify({ 
        error: 'Đã xảy ra lỗi khi xử lý ảnh. Vui lòng thử lại sau hoặc liên hệ hỗ trợ nếu lỗi vẫn tiếp diễn.' 
      }), 
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});