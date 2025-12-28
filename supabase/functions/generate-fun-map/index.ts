import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Helper function to notify admins about AI quota issues
async function notifyAdminAboutQuotaIssue(errorType: string, functionName: string) {
  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    
    const title = errorType === '429' 
      ? '⚠️ AI Rate Limit Exceeded' 
      : '🚨 AI Credits Exhausted';
    
    const message = errorType === '429'
      ? `Hệ thống AI đang bị giới hạn tốc độ tại function: ${functionName}. Vui lòng kiểm tra và chờ vài phút.`
      : `Hết credits AI Lovable tại function: ${functionName}. Vui lòng nạp thêm credits tại Settings → Workspace → Usage.`;
    
    await supabaseAdmin.rpc('notify_admins', {
      _title: title,
      _message: message,
      _type: 'warning'
    });
    
    console.log(`Admin notified about ${errorType} error in ${functionName}`);
  } catch (notifyError) {
    console.error('Failed to notify admin:', notifyError);
  }
}

// Helper function to log feature errors
async function logFeatureError(
  userId: string | null,
  featureName: string,
  errorType: string,
  errorMessage: string,
  prompt?: string,
  metadata?: Record<string, any>
) {
  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    
    const suggestions: Record<string, string> = {
      'rate_limit': 'Hệ thống đang quá tải. Vui lòng thử lại sau 1-2 phút.',
      'credits': 'Bạn cần nạp thêm credits để tiếp tục sử dụng.',
      'content_policy': 'Prompt có thể chứa nội dung không phù hợp. Hãy thử mô tả khác.',
      'unknown': 'Đã xảy ra lỗi. Vui lòng thử lại hoặc liên hệ hỗ trợ.'
    };
    
    await supabaseAdmin.rpc('log_feature_activity', {
      _user_id: userId,
      _feature_name: featureName,
      _action: 'generate',
      _status: 'error',
      _error_type: errorType,
      _error_message: errorMessage,
      _error_suggestion: suggestions[errorType] || suggestions['unknown'],
      _prompt: prompt?.substring(0, 500),
      _metadata: metadata || {}
    });
    
    console.log(`Error logged for feature ${featureName}: ${errorType}`);
  } catch (logError) {
    console.error('Failed to log feature error:', logError);
  }
}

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
      editPrompt,
      labelDetail = "all",
      showWatermark = true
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
        ? `Bạn là chuyên gia về địa lý, văn hóa và nghệ thuật bản đồ. Nhiệm vụ:
1. Phân tích địa điểm được cung cấp
2. Xác định ranh giới hành chính và các địa phương lân cận
3. Liệt kê các địa danh nổi tiếng theo chủ đề
4. Tạo prompt chi tiết để vẽ bản đồ 3D minh họa

QUAN TRỌNG: Prompt phải yêu cầu thể hiện RÕ RÀNG ranh giới địa phương với các vùng lân cận.

Trả về JSON với format:
{
  "location_info": "Thông tin tổng quan về địa điểm và ranh giới",
  "neighboring_areas": ["Địa phương lân cận 1", "Địa phương lân cận 2", ...],
  "landmarks": ["Địa danh 1 - mô tả ngắn", "Địa danh 2 - mô tả ngắn", ...],
  "suggested_elements": ["Yếu tố gợi ý 1", "Yếu tố gợi ý 2", ...],
  "final_prompt": "Prompt hoàn chỉnh để tạo ảnh bản đồ 3D"
}`
        : `You are an expert in geography, culture and cartographic art. Your task:
1. Analyze the given location
2. Identify administrative boundaries and neighboring areas
3. List famous landmarks according to the theme
4. Create a detailed prompt for drawing a 3D illustrated map

IMPORTANT: The prompt must request CLEAR boundaries of the locality with neighboring areas.

Return JSON with format:
{
  "location_info": "Overview information about the location and boundaries",
  "neighboring_areas": ["Neighboring area 1", "Neighboring area 2", ...],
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
Tỷ lệ ảnh: ${width || 1024}x${height || 1024}

Hãy phân tích và tạo prompt chi tiết bằng TIẾNG ANH. Prompt cuối cùng PHẢI:
1. KHÔNG có viền, khung, border hay hiệu ứng kính/lộng kính
2. Ảnh FULL kích thước, bản đồ chiếm TOÀN BỘ khung hình
3. Tên địa danh phải viết CHỮ LỚN, RÕ RÀNG, ĐÚNG CHÍNH TẢ tiếng Việt (có dấu)
4. Ranh giới rõ ràng của ${location} với các địa phương lân cận
5. Địa điểm và các địa danh nổi tiếng theo chủ đề
6. Phong cách nghệ thuật (${styleLabel})
7. Tỷ lệ khung hình ${width || 1024}x${height || 1024}

QUAN TRỌNG: 
- Prompt phải viết bằng tiếng Anh
- Yêu cầu "edge-to-edge map filling entire canvas, NO borders, NO frames, NO glass effects"
- Yêu cầu "large readable Vietnamese text labels with correct spelling and diacritics"`
        : `Location: ${location}
Theme: ${theme || 'General'}
Map style: ${styleLabel}
Quality: ${quality || 'HD'}
Aspect ratio: ${width || 1024}x${height || 1024}

Analyze and create a detailed prompt. The final prompt MUST:
1. Have NO borders, NO frames, NO glass/lens effects
2. Be FULL SIZE, map fills the ENTIRE canvas edge-to-edge
3. Location names must be in LARGE, READABLE text with correct spelling
4. Show clear boundaries of ${location} with neighboring areas
5. Include famous landmarks according to the theme
6. Use art style (${styleLabel})
7. Match aspect ratio ${width || 1024}x${height || 1024}

IMPORTANT:
- Request "edge-to-edge map filling entire canvas, NO borders, NO frames, NO glass effects"
- Request "large readable text labels for all location names"`;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-pro-preview",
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
      // Step 2: Check credits - handle case where user doesn't have credits record
      const { data: balance, error: balanceError } = await supabase.rpc('get_user_credit_balance', { _user_id: user.id });
      console.log('User credit balance:', balance, 'Error:', balanceError);
      
      // If balance is null/0 or less than required
      const currentBalance = balance ?? 0;
      if (currentBalance < 2) {
        const errorMessage = language === 'vi' 
          ? `Không đủ credits. Bạn cần 2 credits, hiện có ${currentBalance} credits.`
          : `Insufficient credits. You need 2 credits, currently have ${currentBalance}.`;
        return new Response(
          JSON.stringify({ 
            error: 'Insufficient credits',
            message: errorMessage,
            code: 'INSUFFICIENT_CREDITS',
            currentBalance
          }),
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
      
      // Core requirements to always include
      let labelRequirement: string;
      switch (labelDetail) {
        case "all":
          labelRequirement = "- Large, readable text labels for ALL location names with correct Vietnamese spelling and diacritics";
          break;
        case "important":
          labelRequirement = "- Show ONLY major/important location names with large readable text labels, skip minor locations";
          break;
        case "none":
          labelRequirement = "- NO text labels, NO location names on the map, pure visual map only";
          break;
        default:
          labelRequirement = "- Large, readable text labels for all location names with correct Vietnamese spelling and diacritics";
      }
      
      const watermarkRequirement = showWatermark 
        ? "- Add a small elegant watermark text 'https://pegasus.io.vn' at the bottom right corner of the image, semi-transparent white or light color that blends with the map"
        : "";

      const coreRequirements = `
CRITICAL REQUIREMENTS:
- Edge-to-edge map filling ENTIRE canvas, NO borders, NO frames, NO margins
- NO glass effects, NO lens effects, NO vignette
${labelRequirement}
- Full ${width}x${height} pixels composition
${watermarkRequirement}`;

      if (customPrompt && customPrompt.trim()) {
        // Append core requirements to user's prompt
        finalPrompt = `${customPrompt}\n${coreRequirements}`;
        console.log('Using custom prompt from user with core requirements');
      } else {
        // Fallback: Build prompt from parameters
        const themeStr = theme || 'local landmarks and scenery';
        finalPrompt = `Create a beautiful ${styleName || 'diorama'} style 3D miniature map illustration of ${location}.
Theme: ${themeStr}.
Style: ${style}, detailed miniature model, aerial view, vibrant colors, ${quality || 'HD'} quality.
${extraNotes ? `Additional details: ${extraNotes}` : ''}
Make it colorful, detailed, and visually appealing like a toy model or board game map.
${coreRequirements}`;
      }

      // Add edit instructions if in edit mode
      if (editMode && editPrompt) {
        finalPrompt = `${finalPrompt}\n\nModifications: ${editPrompt}`;
      }

      console.log('Final prompt:', finalPrompt.substring(0, 400));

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
          model: "google/gemini-3-pro-image-preview",
          messages,
          modalities: ["image", "text"]
        })
      });

      if (!imageResponse.ok) {
        const errorText = await imageResponse.text();
        console.error('Image generation error:', imageResponse.status, errorText);
        
        if (imageResponse.status === 429) {
          await notifyAdminAboutQuotaIssue('429', 'generate-fun-map');
          return new Response(
            JSON.stringify({ 
              error: language === 'vi' 
                ? 'Hệ thống AI đang quá tải. Admin đã được thông báo. Vui lòng thử lại sau vài phút.' 
                : 'AI system is overloaded. Admin has been notified. Please try again in a few minutes.',
              code: 'AI_RATE_LIMIT'
            }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (imageResponse.status === 402) {
          await notifyAdminAboutQuotaIssue('402', 'generate-fun-map');
          return new Response(
            JSON.stringify({ 
              error: language === 'vi' 
                ? 'Hệ thống đã hết quota AI. Admin đã được thông báo để xử lý.' 
                : 'AI quota exhausted. Admin has been notified.',
              code: 'AI_QUOTA_EXHAUSTED'
            }),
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
        const textContent = imageData.choices?.[0]?.message?.content;
        
        // Build more specific error message
        let errorMessage = 'IMAGE_GENERATION_FAILED';
        let errorDetails = '';
        
        if (textContent) {
          console.log('AI text response:', textContent.substring(0, 500));
          // Check for common issues
          if (textContent.toLowerCase().includes('sorry') || textContent.toLowerCase().includes('cannot')) {
            errorMessage = 'CONTENT_POLICY';
            errorDetails = language === 'vi' 
              ? 'Nội dung không phù hợp với chính sách. Vui lòng thử với prompt khác.'
              : 'Content does not comply with policy. Please try a different prompt.';
          } else if (textContent.toLowerCase().includes('error') || textContent.toLowerCase().includes('failed')) {
            errorMessage = 'AI_ERROR';
            errorDetails = language === 'vi'
              ? 'AI gặp lỗi khi tạo ảnh. Vui lòng thử lại.'
              : 'AI encountered an error. Please try again.';
          } else {
            // AI responded with text but no image - likely needs retry
            errorMessage = 'NO_IMAGE_RETURNED';
            errorDetails = language === 'vi'
              ? 'AI không tạo được ảnh lần này. Nhấn thử lại hoặc điều chỉnh prompt.'
              : 'AI did not generate an image this time. Click retry or adjust the prompt.';
          }
        } else {
          errorDetails = language === 'vi'
            ? 'Không nhận được ảnh từ AI. Vui lòng thử lại.'
            : 'No image received from AI. Please try again.';
        }
        
        return new Response(
          JSON.stringify({ 
            error: errorMessage, 
            message: errorDetails,
            canRetry: true 
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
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
    
    // Get user ID for logging
    const authHeader = req.headers.get('Authorization');
    let userId = null;
    if (authHeader) {
      try {
        const token = authHeader.replace('Bearer ', '');
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload.sub;
      } catch {}
    }
    
    await logFeatureError(userId, 'generate-fun-map', 'unknown', error.message);
    
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
