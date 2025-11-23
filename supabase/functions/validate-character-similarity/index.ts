import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { referenceImageUrl, generatedImageUrl } = await req.json();

    if (!referenceImageUrl || !generatedImageUrl) {
      throw new Error('Both reference and generated image URLs are required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log('Validating character similarity between images...');

    // Use Gemini Flash for fast similarity analysis
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Bạn là chuyên gia phân tích facial recognition. Hãy so sánh 2 ảnh này và đánh giá độ giống nhau về:

1. Cấu trúc khuôn mặt (face structure): hình dáng mặt, tỷ lệ các bộ phận
2. Đặc điểm khuôn mặt (facial features): mắt, mũi, miệng, tai, cằm
3. Màu da và texture da (skin tone & texture)
4. Tóc (hair): màu sắc, kiểu dáng, độ dài
5. Biểu cảm và góc nhìn (expression & angle)
6. Body type và trang phục (nếu có trong ảnh)

Trả về JSON với format sau (KHÔNG thêm markdown formatting):
{
  "similarity_score": <số từ 0-100>,
  "face_structure_match": <số từ 0-100>,
  "facial_features_match": <số từ 0-100>,
  "skin_match": <số từ 0-100>,
  "hair_match": <số từ 0-100>,
  "overall_consistency": <số từ 0-100>,
  "is_same_person": <true/false>,
  "differences": ["list các điểm khác biệt"],
  "recommendations": "gợi ý để cải thiện consistency"
}

Chỉ trả về JSON object, không thêm text hay markdown nào khác.`
              },
              {
                type: 'image_url',
                image_url: { url: referenceImageUrl }
              },
              {
                type: 'image_url',
                image_url: { url: generatedImageUrl }
              }
            ]
          }
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI validation error:', response.status, errorText);
      throw new Error('Failed to validate character similarity');
    }

    const aiData = await response.json();
    const aiResponse = aiData.choices?.[0]?.message?.content;

    if (!aiResponse) {
      throw new Error('No response from AI');
    }

    console.log('Raw AI response:', aiResponse);

    // Parse JSON response (remove markdown if present)
    let validationResult;
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      const jsonString = jsonMatch ? jsonMatch[0] : aiResponse;
      validationResult = JSON.parse(jsonString);
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      throw new Error('Invalid AI response format');
    }

    console.log('Validation result:', validationResult);

    // Add pass/fail status based on 85% threshold
    const passed = validationResult.similarity_score >= 85;
    
    return new Response(
      JSON.stringify({
        ...validationResult,
        passed,
        threshold: 85,
        message: passed 
          ? 'Character consistency validated successfully'
          : `Character similarity below threshold (${validationResult.similarity_score}% < 85%)`
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in validate-character-similarity:', error);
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
