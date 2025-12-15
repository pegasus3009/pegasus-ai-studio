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
    const { imageUrl, replaceWith } = await req.json();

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

    // Check credit balance
    const { data: creditBalance } = await supabase.rpc('get_user_credit_balance', {
      _user_id: user.id
    });

    if (!creditBalance || creditBalance < 1) {
      return new Response(
        JSON.stringify({ 
          error: 'Insufficient credits',
          credits_required: 1,
          current_balance: creditBalance || 0
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log('Processing background removal...');

    // Build the prompt based on whether we're removing or replacing
    let prompt = 'Remove the background from this image, keep only the main subject. Make the background completely transparent (alpha channel).';
    
    if (replaceWith) {
      prompt = `Remove the current background and replace it with: ${replaceWith}. Keep the main subject intact and natural looking.`;
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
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
                text: prompt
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

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);

      if (response.status === 429) {
        await notifyAdminAboutQuotaIssue('429', 'remove-background');
        return new Response(
          JSON.stringify({ 
            error: 'Hệ thống AI đang quá tải. Admin đã được thông báo. Vui lòng thử lại sau vài phút.',
            code: 'AI_RATE_LIMIT'
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        await notifyAdminAboutQuotaIssue('402', 'remove-background');
        return new Response(
          JSON.stringify({ 
            error: 'Hệ thống đã hết quota AI. Admin đã được thông báo để xử lý.',
            code: 'AI_QUOTA_EXHAUSTED'
          }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      throw new Error(`AI gateway error: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    const processedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!processedImageUrl) {
      throw new Error('No image URL in AI response');
    }

    console.log('Background processing completed successfully');

    // Deduct credit after successful processing
    try {
      await supabase.rpc('deduct_credit', {
        _user_id: user.id,
        _amount: 1,
        _reference_id: null
      });
      console.log('Credit deducted successfully');
    } catch (creditError) {
      console.error('Failed to deduct credit:', creditError);
      // Continue anyway since image was processed
    }

    return new Response(
      JSON.stringify({ 
        processedImageUrl,
        operation: replaceWith ? 'replace' : 'remove'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in remove-background:', error);
    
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
    
    await logFeatureError(userId, 'remove-background', 'unknown', error.message);
    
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
