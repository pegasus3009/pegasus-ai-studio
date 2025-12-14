import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { prompt, category, language } = await req.json();

    if (!prompt) {
      throw new Error('Prompt is required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log(`Enhancing ${category || 'general'} prompt...`);

    // Category-specific enhancement instructions
    const categoryInstructions: Record<string, string> = {
      portrait: language === 'vi' 
        ? 'Tập trung vào: biểu cảm khuôn mặt, ánh sáng chân dung, góc chụp, tâm trạng'
        : 'Focus on: facial expressions, portrait lighting, camera angle, mood',
      landscape: language === 'vi'
        ? 'Tập trung vào: bố cục thiên nhiên, ánh sáng tự nhiên, độ sâu, thời tiết'
        : 'Focus on: natural composition, natural lighting, depth, weather',
      product: language === 'vi'
        ? 'Tập trung vào: hiển thị sản phẩm rõ ràng, ánh sáng studio, góc quay sản phẩm'
        : 'Focus on: clear product display, studio lighting, product angles',
      art: language === 'vi'
        ? 'Tập trung vào: phong cách nghệ thuật, kỹ thuật vẽ, màu sắc nghệ thuật, composition'
        : 'Focus on: artistic style, painting techniques, artistic colors, composition',
      anime: language === 'vi'
        ? 'Tập trung vào: phong cách anime/manga, màu sắc rực rỡ, line art, biểu cảm anime'
        : 'Focus on: anime/manga style, vibrant colors, line art, anime expressions',
      realistic: language === 'vi'
        ? 'Tập trung vào: chi tiết siêu thực, chất lượng cao, photorealistic, độ sắc nét'
        : 'Focus on: ultra realistic details, high quality, photorealistic, sharpness',
    };

    const categoryGuide = categoryInstructions[category || 'general'] || '';

    const systemMessage = language === 'vi'
      ? `Bạn là chuyên gia viết prompt cho AI tạo ảnh. Nhiệm vụ: nâng cao chất lượng prompt để tạo ra ảnh đẹp hơn.

${categoryGuide ? `Loại ảnh: ${category?.toUpperCase()}\n${categoryGuide}\n` : ''}

Hãy thêm:
- Chi tiết kỹ thuật (4K, ultra detailed, masterpiece, high quality)
- Mô tả ánh sáng và màu sắc cụ thể
- Phong cách nghệ thuật và mood rõ ràng
- Các từ khóa chuyên nghiệp về photography/art

QUY TẮC:
- Chỉ trả về prompt đã enhance, KHÔNG giải thích
- Giữ nguyên ý chính của prompt gốc
- Thêm chi tiết nhưng KHÔNG thay đổi nội dung chính
- Prompt nên dài 50-200 từ`
      : `You are an expert at writing prompts for AI image generation. Task: enhance the prompt to create better images.

${categoryGuide ? `Image type: ${category?.toUpperCase()}\n${categoryGuide}\n` : ''}

Add:
- Technical details (4K, ultra detailed, masterpiece, high quality)
- Specific lighting and color descriptions
- Clear artistic style and mood
- Professional photography/art keywords

RULES:
- Return ONLY the enhanced prompt, NO explanations
- Keep the original meaning intact
- Add details but DO NOT change main content
- Prompt should be 50-200 words`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: `Original prompt: ${prompt}` }
        ]
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      
      if (response.status === 429) {
        await notifyAdminAboutQuotaIssue('429', 'enhance-prompt');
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
        await notifyAdminAboutQuotaIssue('402', 'enhance-prompt');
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
      
      throw new Error(`AI enhancement failed: ${response.status}`);
    }

    const data = await response.json();
    const enhancedPrompt = data.choices?.[0]?.message?.content?.trim();

    if (!enhancedPrompt) {
      throw new Error('No enhanced prompt generated');
    }

    console.log(`Prompt enhanced successfully`);

    return new Response(
      JSON.stringify({
        enhancedPrompt,
        originalPrompt: prompt,
        category
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in enhance-prompt:', error);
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
