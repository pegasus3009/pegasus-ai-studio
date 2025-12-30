import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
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
    const { 
      name,
      physicalTraits, 
      outfit, 
      personality,
      artStyle = 'manga',
      language = 'vi'
    } = await req.json();

    if (!name || (!physicalTraits && !outfit)) {
      return new Response(
        JSON.stringify({ 
          error: language === 'vi' 
            ? 'Thiếu thông tin nhân vật. Cần ít nhất tên và đặc điểm ngoại hình hoặc trang phục.' 
            : 'Missing character info. Need at least name and physical traits or outfit.' 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // Check authorization
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: language === 'vi' ? 'Bạn cần đăng nhập' : 'Please sign in' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client with service role for credit operations
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get user
    const supabaseAuth = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );
    
    const { data: userData, error: userError } = await supabaseAuth.auth.getUser();
    if (userError || !userData.user) {
      return new Response(
        JSON.stringify({ error: language === 'vi' ? 'Không thể xác thực' : 'Authentication failed' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const user = userData.user;

    // Check credits
    const { data: creditData } = await supabaseClient
      .from('user_credits')
      .select('total_credits, used_credits')
      .eq('user_id', user.id)
      .single();

    const creditBalance = creditData ? (creditData.total_credits - creditData.used_credits) : 0;
    if (creditBalance < 1) {
      return new Response(
        JSON.stringify({ 
          error: language === 'vi' ? 'Bạn đã hết credits' : 'Insufficient credits',
          code: 'INSUFFICIENT_CREDITS'
        }),
        { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Generating character reference for: ${name}`);

    // Build character description prompt
    const characterDescription = language === 'vi'
      ? `Nhân vật: ${name}
Đặc điểm ngoại hình: ${physicalTraits || 'không xác định'}
Trang phục: ${outfit || 'không xác định'}
Tính cách: ${personality || 'không xác định'}`
      : `Character: ${name}
Physical traits: ${physicalTraits || 'not specified'}
Outfit: ${outfit || 'not specified'}
Personality: ${personality || 'not specified'}`;

    // Art style mapping
    const stylePrompts: Record<string, string> = {
      'manga': 'anime manga style, clean line art, professional illustration',
      'chibi': 'chibi anime style, cute, super deformed, big head small body',
      'realistic': 'semi-realistic anime style, detailed shading, mature art',
      'action': 'dynamic action manga style, bold lines, intense expression',
      'shojo': 'shoujo manga style, sparkly eyes, soft features, romantic aesthetic'
    };

    const styleModifier = stylePrompts[artStyle] || stylePrompts['manga'];

    // Generate character reference image prompt
    const imagePrompt = language === 'vi'
      ? `Tạo ảnh tham chiếu nhân vật chất lượng cao cho manga/comic:

${characterDescription}

YÊU CẦU QUAN TRỌNG:
- Chỉ vẽ nhân vật đơn lẻ, toàn thân hoặc bán thân
- Nền đơn giản hoặc trắng/gradient nhẹ để làm nổi bật nhân vật
- Thể hiện rõ ràng tất cả đặc điểm ngoại hình: màu tóc, kiểu tóc, màu mắt, dáng người
- Thể hiện rõ ràng trang phục với đầy đủ chi tiết
- Phong cách: ${styleModifier}
- Đây là ảnh CHARACTER SHEET để tham chiếu, cần rõ ràng và nhất quán
- KHÔNG vẽ nhiều góc độ, chỉ 1 góc nhìn đẹp nhất
- Chất lượng cao, chi tiết sắc nét`
      : `Create a high-quality character reference image for manga/comic:

${characterDescription}

IMPORTANT REQUIREMENTS:
- Draw single character only, full body or half body
- Simple background or white/light gradient to highlight character
- Clearly show all physical features: hair color, hairstyle, eye color, body type
- Clearly show outfit with full details
- Style: ${styleModifier}
- This is a CHARACTER SHEET for reference, needs to be clear and consistent
- DO NOT draw multiple angles, only 1 best view
- High quality, sharp details`;

    // Call Lovable AI to generate image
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
            content: imagePrompt
          }
        ],
        modalities: ['image', 'text']
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      
      if (response.status === 429) {
        // Notify admin about rate limit
        await supabaseClient.from('feature_activity_logs').insert({
          feature_name: 'generate-character-reference',
          action: 'ai_rate_limit',
          status: 'error',
          error_type: 'AI_RATE_LIMIT',
          error_message: 'AI Gateway rate limit exceeded',
          user_id: user.id,
        });
        
        return new Response(
          JSON.stringify({ 
            error: language === 'vi' 
              ? 'Hệ thống AI đang quá tải. Vui lòng thử lại sau vài phút.' 
              : 'AI system overloaded. Please try again in a few minutes.',
            code: 'AI_RATE_LIMIT'
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        // Notify admin about quota exhaustion
        await supabaseClient.from('feature_activity_logs').insert({
          feature_name: 'generate-character-reference',
          action: 'ai_quota_exhausted',
          status: 'error',
          error_type: 'AI_QUOTA_EXHAUSTED',
          error_message: 'AI Gateway quota exhausted - needs attention',
          user_id: user.id,
        });
        
        // Also notify admins via notifications table
        const { data: adminIds } = await supabaseClient.rpc('get_admin_user_ids');
        if (adminIds && adminIds.length > 0) {
          const notifications = adminIds.map((adminId: string) => ({
            user_id: adminId,
            type: 'system',
            title: '🚨 AI Quota Exhausted',
            message: 'AI Gateway quota has been exhausted in generate-character-reference. Please check and recharge.',
          }));
          await supabaseClient.from('notifications').insert(notifications);
        }
        
        return new Response(
          JSON.stringify({ 
            error: language === 'vi' 
              ? 'Hệ thống đã hết quota AI.' 
              : 'AI quota exhausted.',
            code: 'AI_QUOTA_EXHAUSTED'
          }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI generation failed: ${response.status}`);
    }

    const data = await response.json();
    const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!imageUrl) {
      console.error('No image generated:', data);
      throw new Error('No image generated');
    }

    // Upload base64 image to storage
    let publicUrl = imageUrl;
    if (imageUrl.startsWith('data:image')) {
      try {
        const match = imageUrl.match(/^data:(.*?);base64,(.*)$/);
        if (match) {
          const mime = match[1];
          const binary = atob(match[2]);
          const len = binary.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
          
          const ext = mime.includes('png') ? 'png' : 'jpg';
          const fileName = `character-refs/${user.id}/${Date.now()}-${name.replace(/\s+/g, '_')}.${ext}`;
          
          const { error: uploadError } = await supabaseClient.storage
            .from('ai-images')
            .upload(fileName, bytes, { contentType: mime, upsert: true });
          
          if (!uploadError) {
            const { data: urlData } = supabaseClient.storage
              .from('ai-images')
              .getPublicUrl(fileName);
            publicUrl = urlData.publicUrl;
          }
        }
      } catch (uploadErr) {
        console.error('Upload error:', uploadErr);
        // Keep base64 if upload fails
      }
    }

    // Deduct 1 credit
    await supabaseClient.rpc('deduct_credit', {
      _user_id: user.id,
      _amount: 1,
      _reference_id: `character-ref-${Date.now()}`
    });

    console.log(`Character reference generated successfully for ${name}`);

    return new Response(
      JSON.stringify({
        success: true,
        imageUrl: publicUrl,
        characterName: name
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in generate-character-reference:', error);
    return new Response(
      JSON.stringify({ error: error.message, success: false }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
