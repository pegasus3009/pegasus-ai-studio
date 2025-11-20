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
                text: `Phân tích hình ảnh này với mức độ chi tiết TUYỆT ĐỐI và cung cấp:

1. Tên phong cách sáng tạo (2-4 từ thể hiện bản chất)

2. Một prompt nghệ thuật CỰC KỲ CHI TIẾT KHÔNG GIỚI HẠN ĐỘ DÀI mô tả cách tái tạo CHÍNH XÁC phong cách này. Prompt phải đủ chi tiết để một AI khác có thể tạo ra hình ảnh GIỐNG HỆT dựa trên mô tả này.

   **YÊU CẦU PROMPT:**
   - KHÔNG GIỚI HẠN SỐ TỪ - hãy viết càng chi tiết càng tốt (tối thiểu 500 từ, khuyến khích 800-1200 từ)
   - Mô tả TỪNG chi tiết nhỏ nhất có thể nhìn thấy trong hình
   - Sử dụng ngôn ngữ kỹ thuật chính xác
   - Bao gồm TẤT CẢ các khía cạnh sau:

   **CHỦ ĐỀ VÀ HÀNH ĐỘNG (mô tả cực kỳ chi tiết):**
   - Chủ thể chính là gì (người, vật, phong cảnh) - mô tả đầy đủ từng đặc điểm
   - Tư thế, góc nhìn, vị trí chính xác của chủ thể
   - Biểu cảm khuôn mặt, ngôn ngữ cơ thể
   - Quần áo, phụ kiện, trang sức (nếu có) - mô tả từng chi tiết
   - Hành động đang thực hiện (nếu có)
   - Tương tác với môi trường xung quanh
   
   **BỐ CỤC VÀ KHUNG HÌNH (phân tích kỹ lưỡng):**
   - Góc chụp chính xác (eye level, high angle, low angle, bird's eye, worm's eye, dutch angle)
   - Khoảng cách và framing (extreme close-up, close-up, medium close-up, medium shot, medium long shot, long shot, extreme long shot)
   - Quy tắc composition áp dụng (rule of thirds, golden ratio, symmetry, leading lines, frame within frame, diagonal lines)
   - Tỷ lệ và cân bằng trong khung hình
   - Vị trí chính xác của từng yếu tố trong khung hình
   - Foreground, middle ground, background elements
   - Negative space và cách sử dụng
   
   **ÁNH SÁNG (mô tả tỉ mỉ):**
   - Hướng ánh sáng chính (front light, backlight, side light, rim light, top light, bottom light)
   - Ánh sáng phụ và fill light
   - Chất lượng ánh sáng (soft, hard, diffused, dramatic, filtered, direct)
   - Nhiệt độ màu chính xác (warm golden, cool blue, neutral daylight, tungsten, fluorescent)
   - Thời gian trong ngày (golden hour, blue hour, midday, sunset, night)
   - Độ tương phản giữa sáng và tối (high contrast, low contrast, medium contrast)
   - Vị trí và hình dạng bóng đổ chi tiết
   - Vị trí và cường độ highlight
   - Nguồn sáng cụ thể (natural sunlight, studio lighting, neon signs, candlelight, firelight, moonlight, artificial lights)
   - Chất lượng bóng (sharp shadows, soft shadows, colored shadows)
   
   **BẢN MÀU (phân tích màu sắc chi tiết):**
   - Màu sắc chính và màu phụ với tên màu cực kỳ cụ thể (ví dụ: crimson red #DC143C, cerulean blue #2A52BE, emerald green #50C878)
   - Phân tích từng vùng màu trong hình
   - Độ bão hòa chính xác (highly vibrant, vibrant, moderately saturated, muted, desaturated, monochrome)
   - Color harmony áp dụng (complementary, analogous, monochromatic, triadic, split-complementary, tetradic)
   - Độ tương phản màu (high contrast colors, low contrast, subtle variations)
   - Gradient và chuyển màu (vị trí, hướng, độ mượt)
   - Tone tổng thể (warm tones, cool tones, neutral tones)
   - Color grading effects
   
   **KỸ THUẬT VÀ PHƯƠNG TIỆN (mô tả kỹ thuật chi tiết):**
   - Medium cụ thể (digital art, oil painting, watercolor, acrylic, pencil sketch, charcoal, pastel, 3D render, photography, mixed media, collage)
   - Kỹ thuật vẽ/chụp chi tiết (brush strokes direction and size, impasto thickness, glazing layers, wet-on-wet, dry brush, ray tracing, photorealistic rendering, cel shading)
   - Phong cách nghệ thuật chính xác (photorealistic, hyperrealistic, anime, manga, cartoon, semi-realistic, stylized, impressionist, expressionist, surreal, abstract, minimalist, maximalist)
   - Bề mặt và hoàn thiện (glossy finish, matte finish, textured surface)
   
   **KẾT CẤU VÀ CHI TIẾT (mô tả từng chi tiết):**
   - Mức độ chi tiết tổng thể (highly detailed, intricate, moderately detailed, minimalist, simplified)
   - Texture của từng vật thể (smooth silk, rough concrete, glossy metal, matte plastic, metallic sheen, fabric weave, skin pores, wood grain, stone texture)
   - Độ sắc nét và focus (sharp focus throughout, selective focus, soft focus, bokeh characteristics, depth of field range)
   - Background elements - mô tả đầy đủ từng chi tiết ở hậu cảnh
   - Foreground elements và cách chúng tương tác với chủ thể
   - Environmental details (weather, time, location, season)
   - Patterns và repetitive elements
   - Small details và easter eggs
   
   **TÂM TRẠNG VÀ BẦU KHÔNG KHÍ (phân tích cảm xúc):**
   - Cảm xúc tổng thể (peaceful, dramatic, energetic, melancholic, mysterious, joyful, tense, serene, chaotic, nostalgic)
   - Atmosphere chi tiết (dreamy, gritty, ethereal, dark and moody, bright and airy, foggy, hazy, clear, mystical, intimate, epic)
   - Storytelling elements và narrative
   - Mood lighting contribution
   - Emotional impact
   
   **HIỆU ỨNG ĐẶC BIỆT (liệt kê tất cả):**
   - Visual effects (motion blur, lens flare, god rays, light leaks, particles, smoke, fog, mist, dust, rain, snow, fire)
   - Post-processing effects (color grading style, vignette strength and color, film grain size and intensity, chromatic aberration, bloom, glow effects)
   - Stylization effects (sketch filter, oil paint effect, HDR, black and white conversion, sepia tone)
   - Digital artifacts hoặc intentional imperfections
   
   **CÀI ĐẶT CAMERA (nếu là photography - mô tả chi tiết):**
   - Focal length chính xác (14mm ultrawide, 24mm wide, 35mm, 50mm standard, 85mm portrait, 135mm telephoto, 200mm+, macro lens)
   - Aperture value (f/1.2, f/1.4, f/1.8, f/2.8, f/4, f/5.6, f/8, f/11, f/16) và depth of field tạo ra
   - ISO value và grain quality/noise characteristics
   - Shutter speed effects (frozen motion, motion blur, long exposure trails)
   - Lens characteristics (distortion, vignetting, bokeh shape)
   - Camera type (DSLR, mirrorless, medium format, film camera)
   
   **TÀI LIỆU THAM KHẢO (nếu có thể nhận diện):**
   - Nghệ sĩ hoặc photographer tương tự (in the style of [artist name])
   - Phong cách thời đại (vintage 1920s, retro 1980s, modern contemporary, futuristic cyberpunk, medieval, baroque, art deco)
   - Film stocks hoặc camera presets (Kodak Portra, Fujifilm Velvia, Cinestill 800T)
   - Chất lượng và độ phân giải (8K ultra HD, 4K, ultra detailed, highly detailed, masterpiece quality, best quality, professional grade)
   - Trending keywords (trending on artstation, award winning, cinematic, epic)

3. Mô tả ngắn gọn (1-2 câu) tóm tắt tinh thần và đặc trưng của phong cách

4. Tối đa 5 tags liên quan và chính xác nhất (ví dụ: anime, watercolor, vibrant, portrait, landscape, cinematic, abstract, realistic, vintage, minimalist)

5. Danh mục chính xác (chọn từ: Art, Photography, Illustration, Design, Anime, Realistic, 3D Render, Abstract, Portrait, Landscape)

**YÊU CẦU BẮT BUỘC CHO OUTPUT:**
- Trả về CHỈ một JSON object hợp lệ
- KHÔNG có văn bản giới thiệu, lời chào, giải thích, hoặc markdown code blocks
- Bắt đầu ngay bằng { và kết thúc bằng }
- Trường "prompt" PHẢI CỰC KỲ CHI TIẾT - KHÔNG GIỚI HẠN ĐỘ DÀI
- Viết prompt bằng TIẾNG VIỆT với thuật ngữ kỹ thuật
- Prompt phải đủ chi tiết để AI có thể TÁI TẠO CHÍNH XÁC hình ảnh

**CẤU TRÚC JSON:**
{
  "name": "tên phong cách ngắn gọn",
  "prompt": "prompt nghệ thuật CỰC KỲ CHI TIẾT KHÔNG GIỚI HẠN ĐỘ DÀI, mô tả TẤT CẢ các khía cạnh từ chủ thể, bố cục, ánh sáng, màu sắc, kỹ thuật, chi tiết, tâm trạng, hiệu ứng đến cài đặt camera, viết bằng tiếng Việt với thuật ngữ kỹ thuật",
  "description": "mô tả ngắn gọn 1-2 câu",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "category": "danh mục"
}

**LƯU Ý CỰC KỲ QUAN TRỌNG:**
Prompt phải TUYỆT ĐỐI chi tiết - hãy tưởng tượng bạn đang hướng dẫn một người mù vẽ lại bức tranh này. Mỗi màu sắc, mỗi bóng đổ, mỗi đường nét, mỗi chi tiết nhỏ nhất đều phải được mô tả. Đây là công thức tái tạo hoàn hảo!`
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
        max_tokens: 4000,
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
