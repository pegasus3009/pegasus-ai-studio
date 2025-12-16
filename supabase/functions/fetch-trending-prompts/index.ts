import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CivitaiImage {
  id: number;
  url: string;
  meta?: {
    prompt?: string;
    negativePrompt?: string;
    Model?: string;
    sampler?: string;
    cfgScale?: number;
    steps?: number;
  };
  stats?: {
    likeCount: number;
    heartCount: number;
    laughCount: number;
    cryCount: number;
  };
}

interface TrendingPrompt {
  title: string;
  title_vi: string;
  description: string;
  description_vi: string;
  base_prompt: string;
  custom_prompts: Array<{
    prompt: string;
    transform_mode: string;
    intensity: number;
    operation: string;
  }>;
  tag: string;
  source: string;
  source_url: string;
  original_prompt: string;
  preview_image_url?: string;
}

async function fetchCivitaiTrending(): Promise<CivitaiImage[]> {
  try {
    // Fetch most popular images from Civitai
    const response = await fetch(
      "https://civitai.com/api/v1/images?limit=20&sort=Most%20Reactions&period=Week",
      {
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      console.error("Civitai API error:", response.status);
      return [];
    }

    const data = await response.json();
    return data.items || [];
  } catch (error) {
    console.error("Error fetching from Civitai:", error);
    return [];
  }
}

async function generateTrendContent(
  prompt: string,
  imageUrl: string,
  LOVABLE_API_KEY: string
): Promise<TrendingPrompt | null> {
  try {
    const systemPrompt = `You are an AI assistant that analyzes image generation prompts and creates trend templates.
Given an original prompt, create a trend template with:
1. A catchy title in English and Vietnamese
2. A short description in English and Vietnamese  
3. An optimized base_prompt for the trend
4. 3 custom prompt variations with different styles
5. A relevant tag (one word, lowercase)

Respond in JSON format only:
{
  "title": "English title (max 50 chars)",
  "title_vi": "Vietnamese title (max 50 chars)",
  "description": "English description (max 100 chars)",
  "description_vi": "Vietnamese description (max 100 chars)",
  "base_prompt": "Optimized prompt for image generation",
  "custom_prompts": [
    {"prompt": "Variation 1", "transform_mode": "enhance", "intensity": 0.8, "operation": "replace"},
    {"prompt": "Variation 2", "transform_mode": "style", "intensity": 0.7, "operation": "replace"},
    {"prompt": "Variation 3", "transform_mode": "creative", "intensity": 0.9, "operation": "replace"}
  ],
  "tag": "single_word_tag"
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: `Analyze this trending prompt and create a trend template:\n\nOriginal Prompt: ${prompt}` },
              { type: "image_url", image_url: { url: imageUrl } },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      console.error("AI API error:", response.status);
      return null;
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) return null;

    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    return {
      ...parsed,
      source: "civitai",
      source_url: imageUrl,
      original_prompt: prompt,
    };
  } catch (error) {
    console.error("Error generating trend content:", error);
    return null;
  }
}

async function generatePreviewImage(
  prompt: string,
  LOVABLE_API_KEY: string
): Promise<string | null> {
  try {
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-image-preview",
        messages: [{ role: "user", content: prompt }],
        modalities: ["image", "text"],
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();
    const imageData = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    return imageData || null;
  } catch (error) {
    console.error("Error generating preview:", error);
    return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify admin
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check admin role
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .single();

    if (!roleData) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { action, limit = 5 } = await req.json();

    if (action === "fetch") {
      console.log("Fetching trending prompts from Civitai...");
      
      // Fetch from Civitai
      const civitaiImages = await fetchCivitaiTrending();
      console.log(`Found ${civitaiImages.length} images from Civitai`);

      // Filter images with prompts
      const validImages = civitaiImages
        .filter((img) => img.meta?.prompt && img.meta.prompt.length > 20)
        .slice(0, limit);

      console.log(`Processing ${validImages.length} valid images`);

      const results: any[] = [];
      const errors: string[] = [];

      for (const img of validImages) {
        try {
          // Check if already exists
          const { data: existing } = await supabase
            .from("trend_templates")
            .select("id")
            .eq("original_prompt", img.meta!.prompt!)
            .single();

          if (existing) {
            console.log("Prompt already exists, skipping");
            continue;
          }

          // Generate trend content using AI
          const trendContent = await generateTrendContent(
            img.meta!.prompt!,
            img.url,
            LOVABLE_API_KEY
          );

          if (!trendContent) {
            errors.push(`Failed to generate content for image ${img.id}`);
            continue;
          }

          // Generate preview image
          const previewBase64 = await generatePreviewImage(
            trendContent.base_prompt,
            LOVABLE_API_KEY
          );

          let previewUrl = img.url; // Use original as fallback

          if (previewBase64) {
            // Upload to storage
            const fileName = `trend-preview-${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
            const base64Data = previewBase64.replace(/^data:image\/\w+;base64,/, "");
            const imageBuffer = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));

            const { data: uploadData, error: uploadError } = await supabase.storage
              .from("trend-previews")
              .upload(fileName, imageBuffer, {
                contentType: "image/png",
                upsert: false,
              });

            if (!uploadError && uploadData) {
              const { data: publicUrl } = supabase.storage
                .from("trend-previews")
                .getPublicUrl(fileName);
              previewUrl = publicUrl.publicUrl;
            }
          }

          // Insert into database as pending
          const { data: insertedTrend, error: insertError } = await supabase
            .from("trend_templates")
            .insert({
              title: trendContent.title,
              description: trendContent.description,
              base_prompt: trendContent.base_prompt,
              custom_prompts: trendContent.custom_prompts,
              tag: trendContent.tag,
              preview_image_url: previewUrl,
              source: "civitai",
              source_url: img.url,
              original_prompt: img.meta!.prompt,
              status: "pending",
              is_active: false,
              fetched_at: new Date().toISOString(),
              created_by: user.id,
            })
            .select()
            .single();

          if (insertError) {
            errors.push(`Failed to insert trend: ${insertError.message}`);
            continue;
          }

          // Add Vietnamese translations
          if (insertedTrend) {
            await supabase.from("dynamic_content_translations").insert([
              {
                content_type: "trend",
                content_id: insertedTrend.id,
                field_name: "title",
                language: "vi",
                translated_value: trendContent.title_vi,
              },
              {
                content_type: "trend",
                content_id: insertedTrend.id,
                field_name: "description",
                language: "vi",
                translated_value: trendContent.description_vi,
              },
            ]);

            results.push({
              id: insertedTrend.id,
              title: trendContent.title,
              source: "civitai",
            });
          }
        } catch (err) {
          console.error("Error processing image:", err);
          errors.push(`Error processing image ${img.id}: ${err}`);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          fetched: results.length,
          results,
          errors: errors.length > 0 ? errors : undefined,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in fetch-trending-prompts:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
