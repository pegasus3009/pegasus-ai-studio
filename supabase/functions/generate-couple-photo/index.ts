import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

// Helper function to log feature errors to database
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
    
    const errorSuggestion = getErrorSuggestion(errorType);
    
    await supabaseAdmin.rpc('log_feature_activity', {
      _user_id: userId,
      _feature_name: featureName,
      _action: 'generate',
      _status: 'error',
      _error_type: errorType,
      _error_message: errorMessage,
      _error_suggestion: errorSuggestion,
      _prompt: prompt?.substring(0, 500),
      _metadata: metadata || {}
    });
    
    console.log(`Error logged for feature ${featureName}: ${errorType}`);
  } catch (logError) {
    console.error('Failed to log feature error:', logError);
  }
}

function getErrorSuggestion(errorType: string): string {
  const suggestions: Record<string, string> = {
    'rate_limit': 'Hệ thống đang quá tải. Vui lòng thử lại sau 1-2 phút.',
    'credits': 'Bạn cần nạp thêm credits để tiếp tục sử dụng.',
    'content_policy': 'Prompt có thể chứa nội dung không phù hợp. Hãy thử mô tả khác.',
    'timeout': 'Yêu cầu quá lâu. Hãy thử với prompt ngắn hơn.',
    'unknown': 'Đã xảy ra lỗi. Vui lòng thử lại hoặc liên hệ hỗ trợ.'
  };
  return suggestions[errorType] || suggestions['unknown'];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { image1, image2, stylePrompt, language } = await req.json();
    
    if (!image1) {
      throw new Error('Image 1 is required');
    }

    if (!stylePrompt) {
      throw new Error('Style prompt is required');
    }

    // Check authorization
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get user
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check credit balance - query directly instead of RPC to work with service_role
    const { data: creditData } = await supabase
      .from('user_credits')
      .select('total_credits, used_credits')
      .eq('user_id', user.id)
      .single();

    const creditBalance = creditData ? (creditData.total_credits - creditData.used_credits) : 0;
    console.log(`User ${user.id} credit balance: ${creditBalance}`);

    if (creditBalance < 1) {
      return new Response(
        JSON.stringify({ 
          error: 'Bạn đã hết credits. Vui lòng nạp thêm để tiếp tục sử dụng.',
          code: 'INSUFFICIENT_CREDITS',
          credits_required: 1,
          current_balance: creditBalance
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // Build the prompt based on whether we have 1 or 2 images
    let systemPrompt = '';
    const content: any[] = [];

    if (image2) {
      // Two separate images
      systemPrompt = language === 'vi' 
        ? `Bạn là chuyên gia tạo ảnh đôi. Nhiệm vụ của bạn là tạo một bức ảnh đẹp với 2 người từ 2 ảnh riêng biệt. Kết hợp cả 2 người vào cùng một khung cảnh với phong cách được yêu cầu. Đảm bảo:
- Giữ nguyên đặc điểm khuôn mặt của cả 2 người
- Bố cục hài hòa, tự nhiên
- Ánh sáng và màu sắc đồng nhất
- Phong cách và bối cảnh nhất quán
- Tạo cảm giác thực tế và chuyên nghiệp

Phong cách yêu cầu: ${stylePrompt}`
        : `You are an expert couple photo creator. Your task is to create a beautiful photo combining 2 people from 2 separate images. Combine both people into the same scene with the requested style. Ensure:
- Preserve facial features of both people
- Harmonious, natural composition
- Consistent lighting and colors
- Consistent style and context
- Create realistic and professional feel

Requested style: ${stylePrompt}`;

      content.push(
        { type: "text", text: systemPrompt },
        { type: "image_url", image_url: { url: image1 } },
        { type: "text", text: "Person 1 from this image ↑" },
        { type: "image_url", image_url: { url: image2 } },
        { type: "text", text: "Person 2 from this image ↑. Now create a couple photo combining both people with the requested style." }
      );
    } else {
      // Single image with 2 people
      systemPrompt = language === 'vi'
        ? `Bạn là chuyên gia chỉnh sửa ảnh đôi. Nhiệm vụ của bạn là biến đổi ảnh có 2 người theo phong cách được yêu cầu. Đảm bảo:
- Giữ nguyên đặc điểm khuôn mặt của cả 2 người
- Thay đổi bối cảnh, trang phục theo yêu cầu
- Ánh sáng và màu sắc phù hợp với phong cách
- Tạo cảm giác chuyên nghiệp và hài hòa
- Composition đẹp mắt

Phong cách yêu cầu: ${stylePrompt}`
        : `You are an expert couple photo editor. Your task is to transform a photo with 2 people according to the requested style. Ensure:
- Preserve facial features of both people
- Change background and outfits as requested
- Lighting and colors match the style
- Create professional and harmonious feel
- Beautiful composition

Requested style: ${stylePrompt}`;

      content.push(
        { type: "text", text: systemPrompt },
        { type: "image_url", image_url: { url: image1 } }
      );
    }

    console.log('Generating couple photo with style:', stylePrompt);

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
            content
          }
        ],
        modalities: ["image", "text"]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        await notifyAdminAboutQuotaIssue('429', 'generate-couple-photo');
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
      if (response.status === 402) {
        await notifyAdminAboutQuotaIssue('402', 'generate-couple-photo');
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
      
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const resultImage = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!resultImage) {
      console.error('No result image in AI response:', JSON.stringify(data));
      const { language } = await req.json().catch(() => ({}));
      return new Response(
        JSON.stringify({ 
          error: language === 'vi' 
            ? 'AI không thể tạo ảnh từ hình ảnh này.' 
            : 'AI could not generate image from this photo.',
          code: 'AI_GENERATION_FAILED',
          suggestion: language === 'vi'
            ? 'Thử: Sử dụng ảnh rõ ràng hơn với khuôn mặt nhìn thẳng, tránh ảnh có nội dung nhạy cảm.'
            : 'Try: Use clearer photos with front-facing faces, avoid sensitive content.'
        }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Deduct credit after successful generation
    try {
      await supabase.rpc('deduct_credit', {
        _user_id: user.id,
        _amount: 1,
        _reference_id: null
      });
      console.log('Credit deducted successfully');
    } catch (creditError) {
      console.error('Failed to deduct credit:', creditError);
      // Continue anyway since image was generated
    }

    return new Response(
      JSON.stringify({ resultImage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in generate-couple-photo function:', error);
    
    // Auto-log error to database
    const authHeader = req.headers.get('Authorization');
    let userId = null;
    if (authHeader) {
      try {
        const token = authHeader.replace('Bearer ', '');
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload.sub;
      } catch {}
    }
    
    await logFeatureError(
      userId,
      'generate-couple-photo',
      'unknown',
      error.message,
      undefined,
      { function: 'generate-couple-photo' }
    );
    
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
