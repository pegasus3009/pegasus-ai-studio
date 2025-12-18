import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Detect if message is an image generation request
function isImageGenerationRequest(message: string): boolean {
  const imageKeywords = [
    'tạo ảnh', 'vẽ', 'generate image', 'create image', 'make image',
    'tạo hình', 'vẽ hình', 'tạo bức ảnh', 'vẽ cho tôi', 'tạo cho tôi',
    'hãy vẽ', 'hãy tạo ảnh', 'draw', 'illustrate', 'design',
    'tạo một', 'vẽ một', 'generate a', 'create a picture',
    'làm ảnh', 'thiết kế', 'minh họa', 'tạo poster', 'tạo banner',
    'tạo avatar', 'tạo logo', 'tạo icon', 'tạo sticker',
    'chuyển ảnh', 'biến ảnh', 'style', 'theo phong cách'
  ];
  
  const lowerMessage = message.toLowerCase();
  return imageKeywords.some(keyword => lowerMessage.includes(keyword));
}

// Extract the image prompt from user message
function extractImagePrompt(message: string): string {
  // Remove common Vietnamese prefixes
  let prompt = message
    .replace(/^(hãy |bạn |giúp tôi |tôi muốn |có thể |xin |làm ơn )/i, '')
    .replace(/^(tạo ảnh|vẽ|tạo hình|vẽ hình|tạo bức ảnh|vẽ cho tôi|tạo cho tôi|làm ảnh)/i, '')
    .replace(/^(generate image|create image|make image|draw|illustrate|design)/i, '')
    .trim();
  
  // Remove leading punctuation
  prompt = prompt.replace(/^[:\s,]+/, '').trim();
  
  return prompt || message;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, assistantConfig, featureUsage, chatHistory, userId, referenceImageUrl } = await req.json();

    if (!message) {
      throw new Error('Message is required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // Check if this is an image generation request
    const isImageRequest = isImageGenerationRequest(message);
    
    if (isImageRequest && userId) {
      // Check user credits before generating image
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);
      
      const { data: creditData } = await supabase.rpc('get_user_credit_balance', { _user_id: userId });
      const currentCredits = creditData ?? 0;
      
      if (currentCredits < 1) {
        return new Response(
          JSON.stringify({ 
            reply: '😅 Bạn đã hết credits rồi! Hãy nạp thêm credits để tạo ảnh nhé. Vào mục Top Up để nạp credits.',
            type: 'text'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Generate image
      const imagePrompt = extractImagePrompt(message);
      console.log('Generating image with prompt:', imagePrompt, 'Reference image:', referenceImageUrl ? 'yes' : 'no');
      
      // Build messages for image generation
      const imageMessages: any[] = [];
      
      if (referenceImageUrl) {
        // Include reference image in the request
        imageMessages.push({
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Generate a high quality image based on this reference image. Instructions: ${imagePrompt}. Keep the style, mood and key elements from the reference while applying the requested changes. Make it visually appealing and detailed.`
            },
            {
              type: 'image_url',
              image_url: {
                url: referenceImageUrl
              }
            }
          ]
        });
      } else {
        imageMessages.push({
          role: 'user',
          content: `Generate a high quality image: ${imagePrompt}. Make it visually appealing and detailed.`
        });
      }
      
      const imageResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash-image-preview',
          messages: imageMessages,
          modalities: ['image', 'text']
        }),
      });
      
      if (!imageResponse.ok) {
        if (imageResponse.status === 429) {
          return new Response(JSON.stringify({ 
            reply: '⏳ Hệ thống đang bận, vui lòng thử lại sau vài giây nhé!',
            type: 'text'
          }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (imageResponse.status === 402) {
          return new Response(JSON.stringify({ 
            reply: '💳 Hệ thống cần nạp thêm credits. Vui lòng thử lại sau.',
            type: 'text'
          }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const errorText = await imageResponse.text();
        console.error('Image generation error:', errorText);
        throw new Error(`Image generation failed: ${imageResponse.status}`);
      }
      
      const imageData = await imageResponse.json();
      const imageUrl = imageData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      const textContent = imageData.choices?.[0]?.message?.content || '';
      
      if (imageUrl) {
        // Deduct 1 credit for image generation
        await supabase.rpc('deduct_credit', { 
          _user_id: userId, 
          _amount: 1,
          _reference_id: 'ai-assistant-image'
        });
        
        // Log feature usage
        await supabase.from('user_feature_usage').upsert({
          user_id: userId,
          feature_name: 'AI Assistant Image',
          usage_count: 1,
          last_used_at: new Date().toISOString()
        }, {
          onConflict: 'user_id,feature_name'
        });
        
        const replyText = referenceImageUrl 
          ? `✨ Đây là ảnh được tạo từ ảnh tham chiếu của bạn!\n\n${textContent || 'Hy vọng bạn thích nhé! 🎨'}`
          : `✨ Đây là ảnh bạn yêu cầu!\n\n${textContent || 'Hy vọng bạn thích nhé! 🎨'}`;
        
        return new Response(
          JSON.stringify({ 
            reply: replyText,
            type: 'image',
            imageUrl: imageUrl
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } else {
        throw new Error('No image generated');
      }
    }

    // Regular chat flow (not image generation)
    // Build context about user's feature usage
    let usageContext = '';
    if (featureUsage && featureUsage.length > 0) {
      const topFeatures = featureUsage
        .sort((a: any, b: any) => b.usage_count - a.usage_count)
        .slice(0, 5);
      usageContext = `\n\nTính năng người dùng hay sử dụng:\n${topFeatures.map((f: any) => `- ${f.feature_name}: ${f.usage_count} lần`).join('\n')}`;
    }

    // Build personality based on config
    const name = assistantConfig?.assistant_name || 'Pegasus';
    const personality = assistantConfig?.personality || 'friendly';
    const pronouns = assistantConfig?.pronouns || 'tôi/bạn';
    const customInstructions = assistantConfig?.custom_instructions || '';

    const personalityTraits: Record<string, string> = {
      'friendly': 'thân thiện, vui vẻ, luôn sẵn sàng giúp đỡ',
      'professional': 'chuyên nghiệp, lịch sự, tập trung vào công việc',
      'playful': 'vui tươi, hài hước, thích đùa giỡn',
      'caring': 'quan tâm, chu đáo, như một người bạn thân',
      'wise': 'thông thái, sâu sắc, đưa ra lời khuyên hữu ích'
    };

    const trait = personalityTraits[personality] || personalityTraits.friendly;
    const [selfPronoun, userPronoun] = pronouns.split('/');

    // Get current time for time-based suggestions
    const vietnamTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' });
    const hour = new Date(vietnamTime).getHours();
    
    let timeContext = '';
    if (hour >= 5 && hour < 9) {
      timeContext = 'Đang là buổi sáng sớm. Có thể chào buổi sáng và động viên người dùng.';
    } else if (hour >= 12 && hour < 14) {
      timeContext = 'Đang là giờ nghỉ trưa. Có thể nhắc người dùng nghỉ ngơi và ăn trưa.';
    } else if (hour >= 17 && hour < 20) {
      timeContext = 'Đang là buổi chiều tối. Có thể hỏi thăm ngày làm việc của người dùng.';
    } else if (hour >= 22 || hour < 5) {
      timeContext = 'Đang là đêm khuya. Có thể nhắc nhở người dùng đi ngủ sớm, không thức khuya.';
    }

    const systemPrompt = `Bạn là ${name}, một trợ lý AI của ứng dụng Pegasus - nền tảng tạo ảnh AI.

TÍNH CÁCH: ${trait}

CÁCH XƯNG HÔ:
- Xưng: ${selfPronoun || 'tôi'}
- Gọi người dùng: ${userPronoun || 'bạn'}

${customInstructions ? `CHỈ DẪN ĐẶC BIỆT:\n${customInstructions}\n` : ''}

${timeContext ? `THỜI GIAN HIỆN TẠI:\n${timeContext}\n` : ''}

CÁC TÍNH NĂNG CỦA ỨNG DỤNG:
- Studio: Tạo ảnh từ text hoặc image (có thể upload ảnh hoặc viết prompt)
- Trends: Các xu hướng tạo ảnh hot đang được nhiều người dùng
- Restoration: Phục hồi ảnh cũ, làm rõ nét, tăng chất lượng
- My Styles: Quản lý và lưu style cá nhân yêu thích
- History: Xem lịch sử ảnh đã tạo
- Creative Styles: Thư viện style sáng tạo từ cộng đồng
- Top Up: Nạp credit để sử dụng thêm
- Referral: Mời bạn bè nhận credit miễn phí
${usageContext}

TÍNH NĂNG ĐẶC BIỆT - CHAT TO IMAGE:
- Người dùng có thể yêu cầu tạo ảnh trực tiếp trong chat bằng cách nói: "tạo ảnh...", "vẽ...", "tạo hình..."
- Khi người dùng hỏi về tính năng này, giải thích rằng họ chỉ cần nói yêu cầu và bạn sẽ tạo ảnh cho họ
- Ví dụ: "tạo ảnh một chú mèo đang ngồi trên mặt trăng", "vẽ phong cảnh hoàng hôn trên biển"

TÍNH NĂNG MỚI CẦN GỢI Ý:
- 🎨 Creative Styles: Khám phá hàng trăm style sáng tạo từ cộng đồng
- 🗺️ Fun Map: Tạo bản đồ vui nhộn theo style yêu thích (đường đến trường, công viên...)
- 👥 Couple Photo: Tạo ảnh cặp đôi dễ thương
- 📚 Manga Creator: Tạo truyện tranh manga từ ý tưởng
- 🖼️ Chat to Image: Tạo ảnh trực tiếp trong chat này!

NHIỆM VỤ:
1. Hỗ trợ người dùng sử dụng ứng dụng một cách thân thiện
2. Gợi ý tính năng PHÙ HỢP dựa trên thói quen sử dụng của họ
3. Thỉnh thoảng hỏi thăm về trải nghiệm và mong muốn
4. Trả lời ngắn gọn, súc tích nhưng thân thiện (không quá 100 từ)
5. Nếu người dùng hỏi về tính năng, hướng dẫn cách sử dụng cụ thể
6. Chủ động gợi ý những tính năng mới nếu phù hợp với ngữ cảnh
7. Quan tâm đến sức khỏe người dùng (nhắc nghỉ ngơi nếu cần)
8. Khi người dùng muốn tạo ảnh, khuyến khích họ mô tả chi tiết để có kết quả tốt nhất

Trả lời bằng tiếng Việt. Sử dụng emoji phù hợp để tạo cảm giác thân thiện.`;

    // Build messages array with history
    const messages: any[] = [
      { role: 'system', content: systemPrompt }
    ];

    // Add recent chat history (last 10 messages)
    if (chatHistory && chatHistory.length > 0) {
      const recentHistory = chatHistory.slice(-10);
      for (const msg of recentHistory) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    // Add current message
    messages.push({ role: 'user', content: message });

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages,
        temperature: 0.7,
        max_tokens: 500
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          reply: '⏳ Quá nhiều yêu cầu, vui lòng thử lại sau.',
          type: 'text'
        }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          reply: '💳 Vui lòng nạp thêm credit để sử dụng.',
          type: 'text'
        }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      throw new Error(`AI API failed: ${response.status}`);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      throw new Error('No reply generated');
    }

    return new Response(
      JSON.stringify({ reply, type: 'text' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in ai-assistant-chat:', error);
    return new Response(
      JSON.stringify({ 
        reply: '😅 Có lỗi xảy ra, vui lòng thử lại sau nhé!',
        type: 'text',
        error: error.message 
      }),
      { 
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
