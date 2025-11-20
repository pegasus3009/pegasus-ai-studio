import "https://deno.land/x/xhr@0.1.0/mod.ts";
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
    const { image1, image2, stylePrompt, language } = await req.json();
    
    if (!image1) {
      throw new Error('Image 1 is required');
    }

    if (!stylePrompt) {
      throw new Error('Style prompt is required');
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
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const resultImage = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!resultImage) {
      throw new Error('No result image in response');
    }

    return new Response(
      JSON.stringify({ resultImage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in generate-couple-photo function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
