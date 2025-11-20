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
                text: `Phân tích hình ảnh này chi tiết và tạo một creative style. Bao gồm:
- Chủ thể chính và hành động
- Phong cách nghệ thuật (realistic, anime, oil painting, v.v.)
- Màu sắc và ánh sáng
- Bố cục và góc nhìn
- Các chi tiết quan trọng
- Tâm trạng và cảm xúc

Trả về một JSON object với cấu trúc sau (KHÔNG có markdown code blocks, KHÔNG có text thừa, CHỈ JSON):
{
  "name": "tên phong cách ngắn gọn 2-4 từ",
  "prompt": "prompt rõ ràng và CỰC KỲ CHI TIẾT để tái tạo lại phong cách này, bao gồm tất cả các yếu tố về chủ thể, hành động, phong cách nghệ thuật, màu sắc, ánh sáng, bố cục, góc nhìn, chi tiết và tâm trạng - viết bằng tiếng Việt",
  "description": "mô tả ngắn gọn 1-2 câu về phong cách",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "category": "chọn một trong: Art, Photography, Illustration, Design, Anime, Realistic, 3D Render"
}`
              },
              {
                type: "image_url",
                image_url: {
                  url: imageData
                }
              }
            ]
          }
        ]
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
