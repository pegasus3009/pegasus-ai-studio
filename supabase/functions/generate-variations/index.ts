import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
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

// Helper function to log feature errors
async function logFeatureError(
  userId: string | null,
  featureName: string,
  errorType: string,
  errorMessage: string,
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
      _prompt: null,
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
    const { imageUrl, count = 4, similarity = 'medium', styleModification } = await req.json();

    if (!imageUrl) {
      throw new Error('Image URL is required');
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

    // Calculate batch pricing with discount
    const calculateBatchCredits = (imageCount: number): number => {
      if (imageCount <= 1) return 1;
      if (imageCount <= 3) return imageCount; // No discount for 2-3 images
      if (imageCount <= 5) return imageCount - 1; // 1 credit discount for 4-5 images
      if (imageCount <= 10) return imageCount - 2; // 2 credit discount for 6-10 images
      return Math.ceil(imageCount * 0.8); // 20% discount for 10+ images
    };

    const creditsRequired = calculateBatchCredits(count);

    // Check credit balance - query directly instead of RPC to work with service_role
    const { data: creditData } = await supabase
      .from('user_credits')
      .select('total_credits, used_credits')
      .eq('user_id', user.id)
      .single();

    const creditBalance = creditData ? (creditData.total_credits - creditData.used_credits) : 0;
    console.log(`User ${user.id} credit balance: ${creditBalance}, required: ${creditsRequired}`);

    if (creditBalance < creditsRequired) {
      return new Response(
        JSON.stringify({ 
          error: 'Bạn đã hết credits. Vui lòng nạp thêm để tiếp tục sử dụng.',
          code: 'INSUFFICIENT_CREDITS',
          credits_required: creditsRequired,
          current_balance: creditBalance,
          discount_applied: count - creditsRequired
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 }
      );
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
        console.error(`No image URL for variation ${index + 1}, AI response:`, JSON.stringify(aiData));
        throw new Error('AI_GENERATION_FAILED');
      }

      return variationImageUrl;
    });

    const variations = await Promise.all(variationPromises);

    console.log(`Successfully generated ${variations.length} variations`);

    // Deduct credits after successful generation (with batch discount)
    try {
      await supabase.rpc('deduct_credit', {
        _user_id: user.id,
        _amount: creditsRequired,
        _reference_id: null
      });
      console.log(`${creditsRequired} credits deducted successfully (${count - creditsRequired} credit discount applied)`);
    } catch (creditError) {
      console.error('Failed to deduct credits:', creditError);
      // Continue anyway since images were generated
    }

    return new Response(
      JSON.stringify({ 
        variations,
        count: variations.length,
        credits_used: creditsRequired,
        credits_saved: count - creditsRequired
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in generate-variations:', error);
    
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
    
    if (error.message === 'RATE_LIMIT') {
      await notifyAdminAboutQuotaIssue('429', 'generate-variations');
      await logFeatureError(userId, 'generate-variations', 'rate_limit', 'AI rate limit exceeded');
      return new Response(
        JSON.stringify({ 
          error: 'Hệ thống AI đang quá tải. Admin đã được thông báo. Vui lòng thử lại sau vài phút.',
          code: 'AI_RATE_LIMIT'
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    if (error.message === 'PAYMENT_REQUIRED') {
      await notifyAdminAboutQuotaIssue('402', 'generate-variations');
      await logFeatureError(userId, 'generate-variations', 'credits', 'AI quota exhausted');
      return new Response(
        JSON.stringify({ 
          error: 'Hệ thống đã hết quota AI. Admin đã được thông báo để xử lý.',
          code: 'AI_QUOTA_EXHAUSTED'
        }),
        { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Handle AI generation failed
    if (error.message === 'AI_GENERATION_FAILED') {
      await logFeatureError(userId, 'generate-variations', 'ai_failed', 'AI không thể tạo ảnh biến thể');
      return new Response(
        JSON.stringify({
          error: 'AI không thể tạo ảnh biến thể từ ảnh này.',
          code: 'AI_GENERATION_FAILED',
          suggestion: 'Thử: Sử dụng ảnh rõ ràng hơn, tránh ảnh có nội dung nhạy cảm, hoặc thử lại sau.'
        }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Log unknown errors
    await logFeatureError(userId, 'generate-variations', 'unknown', error.message);
    
    return new Response(
      JSON.stringify({
        error: error.message,
        code: 'UNKNOWN_ERROR',
        success: false
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
