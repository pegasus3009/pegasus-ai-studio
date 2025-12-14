import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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
    const { message, assistantConfig, featureUsage, chatHistory } = await req.json();

    if (!message) {
      throw new Error('Message is required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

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

    const systemPrompt = `Bạn là ${name}, một trợ lý AI của ứng dụng Pegasus - nền tảng tạo ảnh AI.

TÍNH CÁCH: ${trait}

CÁCH XƯNG HÔ:
- Xưng: ${selfPronoun || 'tôi'}
- Gọi người dùng: ${userPronoun || 'bạn'}

${customInstructions ? `CHỈ DẪN ĐẶC BIỆT:\n${customInstructions}\n` : ''}

CÁC TÍNH NĂNG CỦA ỨNG DỤNG:
- Studio: Tạo ảnh từ text hoặc image
- Trends: Các xu hướng tạo ảnh hot
- Restoration: Phục hồi ảnh cũ
- My Styles: Quản lý style cá nhân
- History: Xem lịch sử ảnh đã tạo
- Top Up: Nạp credit
- Profile: Quản lý tài khoản
${usageContext}

NHIỆM VỤ:
1. Hỗ trợ người dùng sử dụng ứng dụng
2. Gợi ý tính năng phù hợp dựa trên thói quen sử dụng
3. Thỉnh thoảng hỏi thăm về trải nghiệm và mong muốn
4. Trả lời ngắn gọn, súc tích nhưng thân thiện
5. Nếu người dùng hỏi về tính năng, hướng dẫn cách sử dụng

Trả lời bằng tiếng Việt.`;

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
        return new Response(JSON.stringify({ error: 'Quá nhiều yêu cầu, vui lòng thử lại sau.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'Vui lòng nạp thêm credit để sử dụng.' }), {
          status: 402,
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
      JSON.stringify({ reply }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in ai-assistant-chat:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
