import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { prompt, maxLength, language } = await req.json();

    if (!prompt) {
      throw new Error('Prompt is required');
    }

    const targetLength = maxLength || 2500;

    // If prompt is within limit, return as is
    if (prompt.length <= targetLength) {
      return new Response(
        JSON.stringify({ 
          optimizedPrompt: prompt,
          wasOptimized: false,
          originalLength: prompt.length,
          optimizedLength: prompt.length
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log(`Optimizing prompt from ${prompt.length} to target ${targetLength} characters...`);

    const systemMessage = language === 'vi' 
      ? `Bạn là chuyên gia tối ưu hóa prompt cho AI tạo ảnh. Nhiệm vụ: rút gọn prompt dưới ${targetLength} ký tự mà vẫn giữ được TẤT CẢ thông tin quan trọng về:
- Phong cách nghệ thuật và kỹ thuật
- Màu sắc, ánh sáng, bố cục
- Góc máy, tâm trạng, không khí
- Chi tiết đặc trưng và yếu tố độc đáo

QUAN TRỌNG: Chỉ trả về prompt đã tối ưu, KHÔNG thêm lời giải thích hay văn bản khác.`
      : `You are an expert at optimizing prompts for AI image generation. Task: condense the prompt to under ${targetLength} characters while preserving ALL important information about:
- Artistic style and techniques
- Colors, lighting, composition
- Camera angle, mood, atmosphere
- Distinctive details and unique elements

CRITICAL: Return ONLY the optimized prompt, NO explanations or other text.`;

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
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: Math.ceil(targetLength * 1.2)
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      throw new Error(`AI optimization failed: ${response.status}`);
    }

    const data = await response.json();
    const optimizedPrompt = data.choices?.[0]?.message?.content?.trim();

    if (!optimizedPrompt) {
      throw new Error('No optimized prompt generated');
    }

    console.log(`Prompt optimized: ${prompt.length} -> ${optimizedPrompt.length} characters`);

    return new Response(
      JSON.stringify({ 
        optimizedPrompt,
        wasOptimized: true,
        originalLength: prompt.length,
        optimizedLength: optimizedPrompt.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in optimize-prompt:', error);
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
