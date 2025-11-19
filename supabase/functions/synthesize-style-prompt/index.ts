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
    const { analyzedPrompt, userInstructions, language } = await req.json();

    if (!analyzedPrompt) {
      throw new Error('Analyzed prompt is required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const systemMessage = language === 'vi' 
      ? `Bạn là một chuyên gia về prompt engineering cho AI tạo ảnh. Nhiệm vụ của bạn là tổng hợp và tối ưu hóa prompt dựa trên:
1. Prompt đã phân tích từ ảnh mẫu
2. Chỉ dẫn bổ sung từ người dùng (nếu có)

Tạo một prompt hoàn chỉnh, chi tiết và chuyên nghiệp kết hợp cả hai nguồn thông tin. Prompt phải:
- Mô tả rõ ràng và chính xác về bối cảnh, góc chụp, ánh sáng, màu sắc, bố cục của ảnh mẫu
- Bao gồm các chi tiết kỹ thuật (lighting, composition, style, camera angle, mood)
- Tích hợp mượt mà các chỉ dẫn của người dùng
- Tối ưu cho việc tạo ảnh với AI

QUAN TRỌNG: Chỉ trả về prompt cuối cùng, KHÔNG thêm bất kỳ câu giới thiệu, lời chào, hay giải thích nào. Bắt đầu trực tiếp bằng mô tả ảnh.`
      : `You are an expert in prompt engineering for AI image generation. Your task is to synthesize and optimize a prompt based on:
1. The analyzed prompt from the sample image
2. Additional instructions from the user (if provided)

Create a complete, detailed, and professional prompt that combines both sources. The prompt must:
- Clearly describe the context, camera angle, lighting, colors, and composition of the sample image
- Include technical details (lighting, composition, style, camera angle, mood)
- Smoothly integrate user instructions
- Be optimized for AI image generation

IMPORTANT: Return ONLY the final prompt. Do NOT add any introductory phrases, greetings, or explanations. Start directly with the image description.`;

    const userMessage = userInstructions 
      ? `Prompt đã phân tích: ${analyzedPrompt}\n\nChỉ dẫn bổ sung: ${userInstructions}`
      : analyzedPrompt;

    console.log('Synthesizing prompt with AI...');
    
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
          { role: 'user', content: userMessage }
        ],
        temperature: 0.7,
        max_tokens: 500
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      throw new Error(`AI synthesis failed: ${response.status}`);
    }

    const data = await response.json();
    const synthesizedPrompt = data.choices?.[0]?.message?.content?.trim();

    if (!synthesizedPrompt) {
      throw new Error('No prompt generated from AI');
    }

    console.log('Prompt synthesized successfully');

    return new Response(
      JSON.stringify({ 
        synthesizedPrompt,
        success: true 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in synthesize-style-prompt:', error);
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
