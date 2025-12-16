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

interface PromptHeroItem {
  prompt: string;
  imageUrl: string;
  sourceUrl: string;
}

interface LexicaImage {
  id: string;
  prompt: string;
  src: string;
  srcSmall: string;
}

async function fetchCivitaiTrending(): Promise<CivitaiImage[]> {
  try {
    console.log("Fetching from Civitai API...");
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
    console.log(`Civitai returned ${data.items?.length || 0} items`);
    return data.items || [];
  } catch (error) {
    console.error("Error fetching from Civitai:", error);
    return [];
  }
}

async function fetchPromptHeroTrending(): Promise<PromptHeroItem[]> {
  try {
    console.log("Fetching from PromptHero...");
    
    // PromptHero doesn't have a public API, so we'll use a curated approach
    // Fetch from their explore/trending page structure
    const response = await fetch("https://prompthero.com/api/prompts?sort=popular&limit=20", {
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)",
      },
    });

    if (!response.ok) {
      // Fallback: try RSS or alternative endpoints
      console.log("PromptHero API not available, trying alternative...");
      
      // Try fetching from their public sitemap or explore page
      const altResponse = await fetch("https://prompthero.com/top", {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)",
        },
      });

      if (!altResponse.ok) {
        console.error("PromptHero fetch failed:", altResponse.status);
        return [];
      }

      const html = await altResponse.text();
      
      // Parse prompts from HTML (simplified extraction)
      const prompts: PromptHeroItem[] = [];
      
      // Look for structured data or meta tags
      const promptMatches = html.matchAll(/data-prompt="([^"]+)"/g);
      const imageMatches = html.matchAll(/data-image-url="([^"]+)"/g);
      
      const promptArr = [...promptMatches].map(m => m[1]);
      const imageArr = [...imageMatches].map(m => m[1]);
      
      for (let i = 0; i < Math.min(promptArr.length, imageArr.length, 10); i++) {
        if (promptArr[i] && promptArr[i].length > 20) {
          prompts.push({
            prompt: decodeURIComponent(promptArr[i]),
            imageUrl: imageArr[i],
            sourceUrl: `https://prompthero.com/prompt/${i}`,
          });
        }
      }

      // If HTML parsing didn't work, return sample trending prompts
      if (prompts.length === 0) {
        console.log("HTML parsing returned 0 results, skipping PromptHero");
        return [];
      }

      return prompts;
    }

    const data = await response.json();
    return (data.prompts || []).map((p: any) => ({
      prompt: p.prompt || p.text,
      imageUrl: p.image_url || p.imageUrl,
      sourceUrl: p.url || `https://prompthero.com/prompt/${p.id}`,
    }));
  } catch (error) {
    console.error("Error fetching from PromptHero:", error);
    return [];
  }
}

async function fetchLexicaTrending(): Promise<LexicaImage[]> {
  try {
    console.log("Fetching from Lexica.art...");
    
    // Lexica has a search API that returns trending/popular images
    const queries = ["trending art", "popular artwork", "best ai art", "beautiful portrait"];
    const randomQuery = queries[Math.floor(Math.random() * queries.length)];
    
    const response = await fetch(
      `https://lexica.art/api/v1/search?q=${encodeURIComponent(randomQuery)}`,
      {
        headers: {
          "Accept": "application/json",
          "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)",
        },
      }
    );

    if (!response.ok) {
      console.error("Lexica API error:", response.status);
      return [];
    }

    const data = await response.json();
    console.log(`Lexica returned ${data.images?.length || 0} items`);
    
    // Filter for images with good prompts
    return (data.images || [])
      .filter((img: LexicaImage) => img.prompt && img.prompt.length > 30)
      .slice(0, 20);
  } catch (error) {
    console.error("Error fetching from Lexica:", error);
    return [];
  }
}

async function generateTrendContent(
  prompt: string,
  imageUrl: string,
  source: string,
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

    const messages: any[] = [
      { role: "system", content: systemPrompt },
    ];

    // Only include image if URL is valid and accessible
    if (imageUrl && imageUrl.startsWith("http")) {
      messages.push({
        role: "user",
        content: [
          { type: "text", text: `Analyze this trending prompt and create a trend template:\n\nOriginal Prompt: ${prompt}` },
          { type: "image_url", image_url: { url: imageUrl } },
        ],
      });
    } else {
      messages.push({
        role: "user",
        content: `Analyze this trending prompt and create a trend template:\n\nOriginal Prompt: ${prompt}`,
      });
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages,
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
      source,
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

async function logFetchActivity(
  supabase: any,
  source: string,
  fetchedCount: number,
  errorCount: number,
  status: string,
  errors?: string[]
) {
  try {
    await supabase.from("trend_fetch_logs").insert({
      source,
      fetched_count: fetchedCount,
      error_count: errorCount,
      status,
      errors: errors ? { messages: errors } : null,
      completed_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Failed to log fetch activity:", err);
  }
}

async function processTrendingItems(
  items: Array<{ prompt: string; imageUrl: string; sourceUrl: string; source: string }>,
  supabase: any,
  LOVABLE_API_KEY: string,
  userId: string | null,
  limit: number
): Promise<{ results: any[]; errors: string[] }> {
  const results: any[] = [];
  const errors: string[] = [];
  let processed = 0;

  for (const item of items) {
    if (processed >= limit) break;

    try {
      // Check if already exists
      const { data: existing } = await supabase
        .from("trend_templates")
        .select("id")
        .eq("original_prompt", item.prompt)
        .single();

      if (existing) {
        console.log("Prompt already exists, skipping");
        continue;
      }

      // Generate trend content using AI
      const trendContent = await generateTrendContent(
        item.prompt,
        item.imageUrl,
        item.source,
        LOVABLE_API_KEY
      );

      if (!trendContent) {
        errors.push(`Failed to generate content for: ${item.prompt.substring(0, 50)}...`);
        continue;
      }

      // Generate preview image
      const previewBase64 = await generatePreviewImage(
        trendContent.base_prompt,
        LOVABLE_API_KEY
      );

      let previewUrl = item.imageUrl; // Use original as fallback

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
          source: item.source,
          source_url: item.sourceUrl,
          original_prompt: item.prompt,
          status: "pending",
          is_active: false,
          fetched_at: new Date().toISOString(),
          created_by: userId,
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
          source: item.source,
        });
        processed++;
      }
    } catch (err) {
      console.error("Error processing item:", err);
      errors.push(`Error: ${err}`);
    }
  }

  return { results, errors };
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
    
    const body = await req.json();
    const { action, limit = 5, sources = ["civitai"] } = body;

    // Check if this is a cron job call
    const isCronCall = action === "cron-fetch";
    let userId: string | null = null;

    if (!isCronCall) {
      // Verify admin for manual calls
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

      userId = user.id;
    } else {
      console.log("Cron job triggered - bypassing auth check");
    }

    if (action === "fetch" || action === "cron-fetch") {
      console.log(`Fetching trending prompts from sources: ${sources.join(", ")}`);
      
      const allItems: Array<{ prompt: string; imageUrl: string; sourceUrl: string; source: string }> = [];

      // Fetch from Civitai if requested
      if (sources.includes("civitai")) {
        const civitaiImages = await fetchCivitaiTrending();
        const validCivitai = civitaiImages
          .filter((img) => img.meta?.prompt && img.meta.prompt.length > 20)
          .map((img) => ({
            prompt: img.meta!.prompt!,
            imageUrl: img.url,
            sourceUrl: img.url,
            source: "civitai",
          }));
        allItems.push(...validCivitai);
        console.log(`Found ${validCivitai.length} valid items from Civitai`);
      }

      // Fetch from PromptHero if requested
      if (sources.includes("prompthero")) {
        const promptHeroItems = await fetchPromptHeroTrending();
        const validPromptHero = promptHeroItems
          .filter((item) => item.prompt && item.prompt.length > 20)
          .map((item) => ({
            ...item,
            source: "prompthero",
          }));
        allItems.push(...validPromptHero);
        console.log(`Found ${validPromptHero.length} valid items from PromptHero`);
      }

      // Fetch from Lexica if requested
      if (sources.includes("lexica")) {
        const lexicaImages = await fetchLexicaTrending();
        const validLexica = lexicaImages.map((img) => ({
          prompt: img.prompt,
          imageUrl: img.src || img.srcSmall,
          sourceUrl: `https://lexica.art/prompt/${img.id}`,
          source: "lexica",
        }));
        allItems.push(...validLexica);
        console.log(`Found ${validLexica.length} valid items from Lexica`);
      }

      // Process all items
      const { results, errors } = await processTrendingItems(
        allItems,
        supabase,
        LOVABLE_API_KEY,
        userId,
        limit
      );

      // Log the fetch activity
      for (const source of sources) {
        const sourceResults = results.filter(r => r.source === source);
        await logFetchActivity(
          supabase,
          source,
          sourceResults.length,
          errors.length,
          errors.length > 0 ? "completed_with_errors" : "completed",
          errors.length > 0 ? errors : undefined
        );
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
