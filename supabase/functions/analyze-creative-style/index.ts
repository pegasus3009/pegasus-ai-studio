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
                text: `Analyze this image in extreme detail and provide:

1. A creative style name (2-4 words that capture the essence)
2. A COMPREHENSIVE artistic prompt that describes how to recreate this exact style, including:
   - Overall composition and framing
   - Subject matter and positioning
   - Lighting setup (direction, quality, color temperature, shadows, highlights)
   - Color palette (specific colors, saturation, harmony, contrast)
   - Artistic technique and medium (digital, oil paint, watercolor, 3D render, photography, etc.)
   - Texture and detail level
   - Mood and atmosphere
   - Visual effects or special elements
   - Camera settings if photographic (aperture, focal length, depth of field)
   - Post-processing style if applicable
3. A brief description (1-2 sentences) summarizing the visual style
4. Up to 5 relevant tags (e.g., anime, watercolor, vibrant, portrait, landscape, cinematic)
5. A category (e.g., Art, Photography, Illustration, Design, Anime, Realistic, 3D Render)

CRITICAL REQUIREMENTS:
- Return ONLY a valid JSON object
- Do NOT include any introductory text, greetings, explanations, or markdown formatting
- Start immediately with { and end with }
- The prompt field must be EXTREMELY detailed (200-500 words)
- Include specific artistic terminology and technical details

JSON structure:
{
  "name": "style name here",
  "prompt": "ultra-detailed artistic prompt covering all visual aspects mentioned above",
  "description": "brief description here",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "category": "category here"
}

Analyze every visual element: colors (exact shades), lighting (direction, quality, shadows), composition (rule of thirds, symmetry), textures (smooth, rough, glossy), atmosphere (dreamy, dramatic, serene), techniques (brush strokes, rendering style), and any unique characteristics that define this style.`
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
