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

interface PromptItem {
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

interface OpenArtItem {
  id: string;
  prompt: string;
  image_url: string;
}

interface TensorArtItem {
  id: string;
  prompt: string;
  imageUrl: string;
}

// Keywords indicating portrait/character images suitable for face swap
const PORTRAIT_KEYWORDS = [
  'portrait', 'person', 'woman', 'man', 'girl', 'boy', 'face', 'human',
  'character', 'model', 'beauty', 'headshot', 'selfie', 'photo', 'realistic',
  'photorealistic', 'cinematic portrait', 'studio portrait', 'fashion',
  'celebrity', 'actor', 'actress', 'professional', 'beautiful woman',
  'handsome man', 'young woman', 'young man', 'asian', 'european',
  'full body', 'half body', 'upper body', 'close up', 'closeup',
  'looking at camera', 'front view', 'side profile', 'elegant', 'glamour'
];

// Keywords to exclude (abstract, landscapes, objects without people)
const EXCLUDE_KEYWORDS = [
  'landscape', 'scenery', 'abstract', 'pattern', 'texture', 'animal only',
  'building', 'architecture', 'food', 'car', 'vehicle', 'robot only',
  'monster', 'creature', 'no humans', 'nobody', 'empty', 'still life',
  'nsfw', 'nude', 'naked', 'explicit'
];

function isPortraitPrompt(prompt: string): boolean {
  const lowerPrompt = prompt.toLowerCase();
  
  // Check if contains any exclude keywords
  const hasExcludeKeyword = EXCLUDE_KEYWORDS.some(keyword => 
    lowerPrompt.includes(keyword.toLowerCase())
  );
  if (hasExcludeKeyword) return false;
  
  // Check if contains portrait keywords
  const hasPortraitKeyword = PORTRAIT_KEYWORDS.some(keyword => 
    lowerPrompt.includes(keyword.toLowerCase())
  );
  
  return hasPortraitKeyword;
}

async function fetchCivitaiTrending(): Promise<CivitaiImage[]> {
  try {
    console.log("Fetching from Civitai API - prioritizing portraits & trending...");
    
    // Fetch trending/featured images with portrait focus
    const queries = [
      "https://civitai.com/api/v1/images?limit=50&sort=Most%20Reactions&period=Week&nsfw=None",
      "https://civitai.com/api/v1/images?limit=50&sort=Most%20Reactions&period=Month&nsfw=None",
    ];
    
    const allImages: CivitaiImage[] = [];
    
    for (const url of queries) {
      try {
        const response = await fetch(url, {
          headers: { 
            "Content-Type": "application/json",
            "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)"
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          const items = data.items || [];
          
          // Filter for portrait/character images only
          const portraitImages = items.filter((img: CivitaiImage) => {
            if (!img.meta?.prompt) return false;
            return isPortraitPrompt(img.meta.prompt);
          });
          
          allImages.push(...portraitImages);
        } else {
          console.log(`Civitai query failed with status: ${response.status}`);
        }
      } catch (err) {
        console.error("Error fetching Civitai query:", err);
      }
    }
    
    // Sort by reactions (most popular first)
    const sortedImages = allImages.sort((a, b) => {
      const aScore = (a.stats?.likeCount || 0) + (a.stats?.heartCount || 0) * 2;
      const bScore = (b.stats?.likeCount || 0) + (b.stats?.heartCount || 0) * 2;
      return bScore - aScore;
    });
    
    // Remove duplicates based on ID
    const uniqueImages = sortedImages.filter((img, index, self) =>
      index === self.findIndex(i => i.id === img.id)
    );
    
    console.log(`Civitai: Found ${uniqueImages.length} portrait images from ${allImages.length} total`);
    return uniqueImages.slice(0, 30);
  } catch (error) {
    console.error("Error fetching from Civitai:", error);
    return [];
  }
}

// Fetch from OpenArt.ai - curated AI art platform
async function fetchOpenArtTrending(): Promise<PromptItem[]> {
  try {
    console.log("Fetching from OpenArt.ai - portrait focus...");
    
    // OpenArt has a GraphQL-like API for exploring prompts
    const searchQueries = [
      "portrait photography woman",
      "cinematic portrait man",
      "professional headshot",
      "fashion model editorial",
      "realistic human portrait"
    ];
    
    const allItems: PromptItem[] = [];
    
    for (const query of searchQueries.slice(0, 3)) {
      try {
        const response = await fetch(
          `https://openart.ai/api/explore?q=${encodeURIComponent(query)}&limit=20`,
          {
            headers: {
              "Accept": "application/json",
              "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)",
            },
          }
        );
        
        if (response.ok) {
          const data = await response.json();
          const items = (data.items || data.results || [])
            .filter((item: any) => {
              const prompt = item.prompt || item.text || "";
              return prompt.length > 30 && isPortraitPrompt(prompt);
            })
            .map((item: any) => ({
              prompt: item.prompt || item.text,
              imageUrl: item.image_url || item.imageUrl || item.url,
              sourceUrl: `https://openart.ai/discovery/${item.id || item._id}`,
            }));
          allItems.push(...items);
        }
        
        await new Promise(resolve => setTimeout(resolve, 300));
      } catch (err) {
        console.error("Error fetching OpenArt query:", err);
      }
    }
    
    console.log(`OpenArt: Found ${allItems.length} portrait prompts`);
    return allItems.slice(0, 20);
  } catch (error) {
    console.error("Error fetching from OpenArt:", error);
    return [];
  }
}

// Fetch from Tensor.art - popular AI art community
async function fetchTensorArtTrending(): Promise<PromptItem[]> {
  try {
    console.log("Fetching from Tensor.art - portrait focus...");
    
    const response = await fetch(
      "https://tensor.art/api/community/posts?category=hot&limit=50",
      {
        headers: {
          "Accept": "application/json",
          "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)",
        },
      }
    );
    
    if (!response.ok) {
      console.log(`Tensor.art API returned status: ${response.status}`);
      return [];
    }
    
    const data = await response.json();
    const posts = data.posts || data.items || data.data || [];
    
    const portraitPosts = posts
      .filter((post: any) => {
        const prompt = post.prompt || post.description || "";
        return prompt.length > 30 && isPortraitPrompt(prompt);
      })
      .map((post: any) => ({
        prompt: post.prompt || post.description,
        imageUrl: post.image_url || post.imageUrl || post.cover,
        sourceUrl: `https://tensor.art/posts/${post.id}`,
      }));
    
    console.log(`Tensor.art: Found ${portraitPosts.length} portrait posts`);
    return portraitPosts.slice(0, 20);
  } catch (error) {
    console.error("Error fetching from Tensor.art:", error);
    return [];
  }
}

// Fetch curated portrait prompts - reliable fallback with quality prompts
async function fetchCuratedPortraitPrompts(): Promise<PromptItem[]> {
  console.log("Loading curated portrait prompts...");
  
  // High-quality curated prompts specifically designed for face swap
  const curatedPrompts = [
    {
      prompt: "Professional headshot portrait of a confident business executive, studio lighting, neutral background, sharp focus, wearing formal attire, looking directly at camera, 8k quality",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Cinematic portrait of an elegant woman in golden hour lighting, soft bokeh background, natural makeup, flowing hair, film grain, shot on 85mm lens, atmospheric mood",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Fashion editorial portrait, high-end magazine style, dramatic lighting, bold colors, confident pose, professional model, retouched skin, studio photography",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Vintage Hollywood glamour portrait, black and white, classic film star style, dramatic shadows, elegant jewelry, sophisticated hairstyle, timeless beauty",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Modern K-pop idol style portrait, flawless skin, vibrant colors, trendy hairstyle, youth fashion, studio lighting, high definition, looking at camera",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Artistic portrait with dramatic chiaroscuro lighting, renaissance inspired, rich colors, painterly quality, emotional expression, fine art photography",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Superhero movie poster style portrait, epic lighting, dynamic pose, powerful expression, detailed costume, cinematic color grading, blockbuster aesthetic",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Anime-inspired real person portrait, large expressive eyes, soft features, pastel color palette, magical atmosphere, dreamy bokeh, kawaii aesthetic",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Royal portrait in ornate palace setting, wearing crown and royal robes, regal pose, luxurious background, oil painting style, majestic lighting",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Cyberpunk character portrait, neon lights reflection, futuristic city background, tech implants, holographic effects, rain atmosphere, blade runner style",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Romantic wedding portrait, soft natural light, dreamy atmosphere, elegant dress, beautiful flowers, emotional moment, fine art photography style",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Fantasy elf character portrait, pointed ears, ethereal beauty, forest background, magical lighting, detailed costume, mystical atmosphere",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Professional athlete portrait, dynamic action pose, sports equipment, stadium background, intense expression, dramatic lighting, victory moment",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Traditional Asian beauty portrait, hanfu or hanbok costume, elegant hairstyle, cherry blossom background, soft lighting, cultural aesthetic",
      imageUrl: "",
      sourceUrl: "curated",
    },
    {
      prompt: "Steampunk adventurer portrait, Victorian era costume, brass goggles, mechanical accessories, aged sepia tones, industrial background",
      imageUrl: "",
      sourceUrl: "curated",
    },
  ];
  
  return curatedPrompts.map(p => ({
    ...p,
    source: "curated"
  }));
}

// Try Lexica with updated approach
async function fetchLexicaTrending(): Promise<PromptItem[]> {
  try {
    console.log("Fetching from Lexica.art - portrait focus...");
    
    const portraitQueries = [
      "portrait photography professional",
      "cinematic portrait lighting",
      "fashion model headshot",
    ];
    
    const allItems: PromptItem[] = [];
    
    for (const query of portraitQueries) {
      try {
        // Try the search API
        const response = await fetch(
          `https://lexica.art/api/v1/search?q=${encodeURIComponent(query)}&limit=20`,
          {
            headers: {
              "Accept": "application/json",
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          const images = (data.images || [])
            .filter((img: LexicaImage) => {
              if (!img.prompt || img.prompt.length < 30) return false;
              return isPortraitPrompt(img.prompt);
            })
            .map((img: LexicaImage) => ({
              prompt: img.prompt,
              imageUrl: img.src || img.srcSmall,
              sourceUrl: `https://lexica.art/prompt/${img.id}`,
            }));
          allItems.push(...images);
        } else {
          console.log(`Lexica query failed: ${response.status}`);
        }
        
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (err) {
        console.error("Error fetching Lexica query:", err);
      }
    }
    
    // Remove duplicates
    const uniqueItems = allItems.filter((item, index, self) =>
      index === self.findIndex(i => i.prompt === item.prompt)
    );
    
    console.log(`Lexica: Found ${uniqueItems.length} portrait images`);
    return uniqueItems.slice(0, 20);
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
    const systemPrompt = `You are an AI assistant that analyzes image generation prompts for a face-swap/character replacement app.

IMPORTANT: Only process prompts that feature a clear human subject (person, character, portrait) where users can replace their face/body into the image.

Given an original prompt, analyze and determine:
1. Is this suitable for face/character replacement? (must have clear human subject)
2. If YES, create a trend template

Respond in JSON format only:
{
  "suitable_for_face_swap": true/false,
  "rejection_reason": "reason if not suitable (optional)",
  "title": "English title (max 50 chars) - catchy and descriptive",
  "title_vi": "Vietnamese title (max 50 chars)",
  "description": "English description (max 100 chars) - emphasize the style/look users can achieve",
  "description_vi": "Vietnamese description (max 100 chars)",
  "base_prompt": "Optimized prompt that keeps the style but allows face replacement. Include: [subject] placeholder where the person should be",
  "custom_prompts": [
    {"prompt": "Variation with different lighting/mood", "transform_mode": "enhance", "intensity": 0.8, "operation": "replace"},
    {"prompt": "Variation with different style", "transform_mode": "style", "intensity": 0.7, "operation": "replace"},
    {"prompt": "Variation with creative twist", "transform_mode": "creative", "intensity": 0.9, "operation": "replace"}
  ],
  "tag": "single_word_tag"
}

If NOT suitable for face swap (no human, abstract, landscape only), return:
{
  "suitable_for_face_swap": false,
  "rejection_reason": "Brief explanation why"
}`;

    const messages: any[] = [
      { role: "system", content: systemPrompt },
    ];

    // Only include image if URL is valid and accessible
    if (imageUrl && imageUrl.startsWith("http")) {
      messages.push({
        role: "user",
        content: [
          { type: "text", text: `Analyze this trending image prompt for face-swap suitability:\n\nOriginal Prompt: ${prompt}` },
          { type: "image_url", image_url: { url: imageUrl } },
        ],
      });
    } else {
      messages.push({
        role: "user",
        content: `Analyze this trending prompt for face-swap suitability:\n\nOriginal Prompt: ${prompt}`,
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
    
    // Check if suitable for face swap
    if (!parsed.suitable_for_face_swap) {
      console.log(`Rejected prompt (not suitable for face swap): ${parsed.rejection_reason || 'No human subject'}`);
      return null;
    }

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
    const { action, limit = 5, sources = ["civitai", "openart", "tensorart", "curated"] } = body;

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

      // Fetch from OpenArt if requested
      if (sources.includes("openart")) {
        const openArtItems = await fetchOpenArtTrending();
        const validOpenArt = openArtItems
          .filter((item: PromptItem) => item.prompt && item.prompt.length > 20)
          .map((item: PromptItem) => ({
            ...item,
            source: "openart",
          }));
        allItems.push(...validOpenArt);
        console.log(`Found ${validOpenArt.length} valid items from OpenArt`);
      }

      // Fetch from Tensor.art if requested
      if (sources.includes("tensorart")) {
        const tensorItems = await fetchTensorArtTrending();
        const validTensor = tensorItems
          .filter((item: PromptItem) => item.prompt && item.prompt.length > 20)
          .map((item: PromptItem) => ({
            ...item,
            source: "tensorart",
          }));
        allItems.push(...validTensor);
        console.log(`Found ${validTensor.length} valid items from Tensor.art`);
      }

      // Fetch from Lexica if requested
      if (sources.includes("lexica")) {
        const lexicaItems = await fetchLexicaTrending();
        const validLexica = lexicaItems
          .filter((item: PromptItem) => item.prompt && item.prompt.length > 20)
          .map((item: PromptItem) => ({
            ...item,
            source: "lexica",
          }));
        allItems.push(...validLexica);
        console.log(`Found ${validLexica.length} valid items from Lexica`);
      }

      // Fetch curated prompts if requested (always reliable)
      if (sources.includes("curated")) {
        const curatedItems = await fetchCuratedPortraitPrompts();
        allItems.push(...curatedItems.map((item: PromptItem) => ({
          ...item,
          source: "curated",
        })));
        console.log(`Added ${curatedItems.length} curated portrait prompts`);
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
