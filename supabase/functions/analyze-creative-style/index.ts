import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface AnalyzeRequest {
  imageData: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageData }: AnalyzeRequest = await req.json();

    if (!imageData) {
      return new Response(
        JSON.stringify({ error: "Image data is required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY is not configured");
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    console.log("Analyzing image with AI...");

    // Call Lovable AI to analyze the image with detailed analysis
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Phân tích hình ảnh này CỰC KỲ CHI TIẾT và cung cấp:

1. Tên phong cách sáng tạo (2-4 từ thể hiện bản chất)
2. Một prompt nghệ thuật CỰC KỲ CHI TIẾT mô tả cách tái tạo chính xác phong cách này, bao gồm:
   
   **CHỦ ĐỀ VÀ HÀNH ĐỘNG:**
   - Chủ thể chính là gì (người, vật, phong cảnh)
   - Hành động hoặc tư thế cụ thể
   - Biểu cảm và cảm xúc
   
   **BỐ CỤC VÀ KHUNG HÌNH:**
   - Góc chụp (eye level, high angle, low angle, bird's eye, worm's eye)
   - Khoảng cách (close-up, medium shot, wide shot, extreme close-up)
   - Quy tắc composition (rule of thirds, golden ratio, symmetry, leading lines)
   - Tỷ lệ khung hình và vị trí các yếu tố
   
   **ÁNH SÁNG:**
   - Hướng ánh sáng (front light, backlight, side light, rim light)
   - Chất lượng ánh sáng (soft, hard, diffused, dramatic)
   - Nhiệt độ màu (warm, cool, golden hour, blue hour)
   - Độ tương phản giữa sáng và tối
   - Vị trí bóng đổ và highlight
   - Nguồn sáng (natural sunlight, studio lighting, neon, candlelight)
   
   **BẢN MÀU:**
   - Màu sắc chính và màu phụ (tên màu cụ thể: crimson red, cerulean blue, emerald green)
   - Độ bão hòa (vibrant, muted, pastel, desaturated)
   - Harmony màu sắc (complementary, analogous, monochromatic, triadic)
   - Độ tương phản màu
   - Gradient và chuyển màu
   
   **KỸ THUẬT VÀ PHƯƠNG TIỆN:**
   - Medium cụ thể (digital art, oil painting, watercolor, acrylic, pencil sketch, 3D render, photography, mixed media)
   - Kỹ thuật vẽ/chụp (brush strokes, impasto, glazing, wet-on-wet, ray tracing, photorealistic rendering)
   - Phong cách nghệ thuật (realistic, anime, manga, cartoon, impressionist, expressionist, surreal, abstract, hyperrealistic)
   
   **KẾT CẤU VÀ CHI TIẾT:**
   - Độ chi tiết (highly detailed, minimalist, intricate patterns)
   - Texture (smooth, rough, glossy, matte, metallic, fabric, skin texture)
   - Độ sắc nét (sharp focus, soft focus, bokeh, depth of field)
   - Các chi tiết quan trọng (accessories, background elements, environmental details)
   
   **TÂM TRẠNG VÀ BẦU KHÔNG KHÍ:**
   - Cảm xúc tổng thể (peaceful, dramatic, energetic, melancholic, mysterious, joyful)
   - Atmosphere (dreamy, gritty, ethereal, dark, bright, foggy, clear)
   - Storytelling elements
   
   **HIỆU ỨNG ĐẶC BIỆT:**
   - Effects (motion blur, lens flare, god rays, particles, smoke, fog)
   - Post-processing (color grading, vignette, film grain, chromatic aberration)
   - Stylization effects
   
   **CÀI ĐẶT CAMERA (nếu là photography):**
   - Focal length (wide angle, telephoto, macro, fisheye)
   - Aperture (f/1.4, f/2.8, f/8) và depth of field
   - ISO và grain quality
   - Shutter speed effects
   
   **TÀI LIỆU THAM KHẢO:**
   - Nghệ sĩ hoặc phong cách tương tự (in the style of...)
   - Thời đại hoặc xu hướng (vintage, modern, futuristic, retro)
   - Chất lượng render (8K, ultra detailed, masterpiece, best quality)

3. Mô tả ngắn gọn (1-2 câu) tóm tắt phong cách thị giác
4. Tối đa 5 tags liên quan (ví dụ: anime, watercolor, vibrant, portrait, landscape, cinematic)
5. Danh mục (ví dụ: Art, Photography, Illustration, Design, Anime, Realistic, 3D Render)

YÊU CẦU BẮT BUỘC:
- Trả về CHỈ một JSON object hợp lệ
- KHÔNG bao gồm bất kỳ văn bản giới thiệu, lời chào, giải thích hoặc markdown formatting
- Bắt đầu ngay với { và kết thúc với }
- Trường prompt PHẢI CỰC KỲ CHI TIẾT (300-600 từ)
- Bao gồm thuật ngữ nghệ thuật cụ thể và chi tiết kỹ thuật
- Mô tả prompt PHẢI bằng TIẾNG VIỆT và chi tiết như một công thức để AI có thể tái tạo chính xác

Cấu trúc JSON:
{
  "name": "tên phong cách",
  "prompt": "prompt nghệ thuật cực kỳ chi tiết bao gồm TẤT CẢ các khía cạnh thị giác đã đề cập ở trên, mô tả bằng tiếng Việt",
  "description": "mô tả ngắn gọn",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "category": "danh mục"
}

Phân tích TỪNG yếu tố thị giác: màu sắc (tông màu chính xác), ánh sáng (hướng, chất lượng, bóng đổ), bố cục (rule of thirds, symmetry), texture (mịn, nhám, bóng), atmosphere (mơ màng, kịch tính, thanh bình), kỹ thuật (nét vẽ, phong cách render), và mọi đặc điểm độc đáo định nghĩa phong cách này.

LƯU Ý: Prompt phải chi tiết đến mức một AI khác có thể tạo ra hình ảnh gần giống y hệt dựa trên prompt này!`
              },
              {
                type: "image_url",
                image_url: {
                  url: imageData
                }
              }
            ]
          }
        ],
        max_tokens: 2000,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI API error:", errorText);
      throw new Error(`AI API error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    console.log("AI Response received");

    const messageContent = aiData.choices?.[0]?.message?.content;
    if (!messageContent) {
      throw new Error("No content in AI response");
    }

    // Parse the JSON response from AI
    let analysisResult;
    try {
      // Try to extract JSON from the response (in case it's wrapped in markdown code blocks)
      const jsonMatch = messageContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisResult = JSON.parse(jsonMatch[0]);
      } else {
        analysisResult = JSON.parse(messageContent);
      }
    } catch (parseError) {
      console.error("Error parsing AI response:", parseError);
      console.log("Raw AI response:", messageContent);
      throw new Error("Failed to parse AI response");
    }

    return new Response(
      JSON.stringify(analysisResult),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      }
    );
  } catch (error: any) {
    console.error("Error in analyze-creative-style function:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Internal server error" }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
