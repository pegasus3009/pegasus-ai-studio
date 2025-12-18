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
  };
  stats?: {
    likeCount: number;
    heartCount: number;
  };
}

interface PromptResult {
  id: string;
  prompt: string;
  imageUrl: string;
  sourceUrl: string;
  source: string;
  name?: string;
  description?: string;
  tags?: string[];
  category?: string;
  score?: number;
}

// Keywords for realistic portrait content - MUST have at least one
const REALISTIC_KEYWORDS = [
  'realistic', 'photorealistic', 'hyperrealistic', 'photo', 'photography',
  'real person', 'raw photo', 'dslr', 'cinematic', '8k uhd', '8k',
  'film grain', 'detailed skin', 'skin texture', 'natural lighting',
  'studio lighting', 'professional photo', 'headshot', 'portrait photo',
  'film photography', 'analog', 'kodak', 'fujifilm', 'canon', 'nikon',
  'detailed face', 'skin pores', 'real human', 'professional portrait'
];

// Keywords for portrait/character - bonus points
const PORTRAIT_KEYWORDS = [
  'portrait', 'person', 'woman', 'man', 'girl', 'boy', 'face', 'human',
  'character', 'model', 'beauty', 'headshot', 'fashion', 'elegant',
  'glamour', 'professional', 'close-up', 'upper body'
];

// STRONG exclusion for anime/cartoon content
const EXCLUDE_KEYWORDS = [
  // Anime/Manga specific
  'anime', 'manga', 'chibi', '2d', 'cartoon', 'illustration', 'illustrated',
  'cel shaded', 'cel-shaded', 'toon', 'comic', 'webtoon', 'manhwa', 'manhua',
  'pixar', 'disney', 'animated', 'animation', 'drawn', 'sketch',
  
  // Anime art styles
  'flat color', 'flat shading', 'lineart', 'line art', 'ink drawing',
  'digital art', 'digital painting', 'concept art', 'game art',
  
  // Anime games/series
  'genshin', 'genshin impact', 'honkai', 'azur lane', 'arknights', 'fate',
  'naruto', 'one piece', 'demon slayer', 'attack on titan', 'jujutsu kaisen',
  'my hero academia', 'dragon ball', 'sword art online', 're:zero',
  'konosuba', 'overlord', 'isekai', 'light novel', 'visual novel', 'gacha',
  'hoyoverse', 'mihoyo', 'blue archive', 'nikke', 'epic seven',
  
  // Anime characters/styles
  'vtuber', 'virtual youtuber', 'hololive', 'nijisanji', 'waifu',
  'kemono', 'furry', 'anthro', 'anthropomorphic', 'catgirl', 'neko',
  'moe', 'kawaii style', 'bishoujo', 'bishounen', 'shoujo', 'shounen',
  'ahoge', 'twintails', 'twin tails', 'hair ribbon',
  
  // NSFW/Inappropriate
  'nsfw', 'nude', 'naked', 'explicit', 'hentai', 'ecchi', 'lewd',
  'gore', 'violence', 'blood', 'horror',
  
  // Non-portrait content
  'landscape', 'scenery', 'abstract', 'pattern', 'animal only',
  'building', 'architecture', 'food', 'car', 'robot only',
  'monster', 'no humans', 'creature', 'beast',
  
  // Art style indicators for non-realistic
  'watercolor', 'oil painting style', 'impressionist', 'surreal',
  'low poly', '3d render', 'cgi', 'unreal engine', 'stylized'
];

// Calculate realism score for a prompt
function calculateRealisticScore(prompt: string): number {
  const lowerPrompt = prompt.toLowerCase();
  let score = 0;
  
  // +3 for each realistic keyword
  REALISTIC_KEYWORDS.forEach(k => {
    if (lowerPrompt.includes(k)) score += 3;
  });
  
  // +1 for each portrait keyword
  PORTRAIT_KEYWORDS.forEach(k => {
    if (lowerPrompt.includes(k)) score += 1;
  });
  
  // -10 for each exclude keyword (heavy penalty)
  EXCLUDE_KEYWORDS.forEach(k => {
    if (lowerPrompt.includes(k)) score -= 10;
  });
  
  return score;
}

// Check if prompt is suitable (realistic portrait, not anime)
function isRealisticPortrait(prompt: string): boolean {
  const lowerPrompt = prompt.toLowerCase();
  
  // First check exclusions - reject if any found
  const hasExclude = EXCLUDE_KEYWORDS.some(k => lowerPrompt.includes(k));
  if (hasExclude) return false;
  
  // Must have at least one realistic keyword
  const hasRealistic = REALISTIC_KEYWORDS.some(k => lowerPrompt.includes(k));
  
  // Should also have portrait-related content
  const hasPortrait = PORTRAIT_KEYWORDS.some(k => lowerPrompt.includes(k));
  
  return hasRealistic && hasPortrait;
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
}

// Fetch from Civitai with realistic-focused queries
async function fetchCivitai(): Promise<PromptResult[]> {
  try {
    console.log("Fetching from Civitai (realistic only)...");
    
    // Use specific realistic search queries
    const queries = [
      "photorealistic portrait",
      "realistic photography woman",
      "professional headshot",
      "cinematic portrait realistic"
    ];
    
    const allItems: PromptResult[] = [];
    
    for (const query of queries) {
      try {
        const response = await fetch(
          `https://civitai.com/api/v1/images?limit=30&sort=Most%20Reactions&period=Week&nsfw=None&query=${encodeURIComponent(query)}`,
          { headers: { "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)" } }
        );
        
        if (response.ok) {
          const data = await response.json();
          const items = (data.items || [])
            .filter((img: CivitaiImage) => img.meta?.prompt && isRealisticPortrait(img.meta.prompt))
            .map((img: CivitaiImage) => {
              const score = calculateRealisticScore(img.meta!.prompt!);
              return {
                id: generateId(),
                prompt: img.meta!.prompt!,
                imageUrl: img.url,
                sourceUrl: img.url,
                source: "civitai",
                tags: ["civitai", "realistic", "portrait"],
                category: "Realistic Portrait",
                score
              };
            })
            .filter((item: PromptResult) => item.score! > 0);
          
          allItems.push(...items);
        }
        await new Promise(r => setTimeout(r, 300));
      } catch (err) {
        console.error("Civitai query error:", err);
      }
    }
    
    // Sort by score and return top items
    allItems.sort((a, b) => (b.score || 0) - (a.score || 0));
    console.log(`Civitai: ${allItems.length} realistic results`);
    return allItems.slice(0, 25);
  } catch (error) {
    console.error("Civitai error:", error);
    return [];
  }
}

// Fetch from OpenArt with realistic queries
async function fetchOpenArt(): Promise<PromptResult[]> {
  try {
    console.log("Fetching from OpenArt (realistic only)...");
    const queries = [
      "photorealistic portrait photography",
      "realistic woman portrait 8k",
      "professional headshot photo",
      "cinematic portrait film",
      "studio portrait realistic"
    ];
    const allItems: PromptResult[] = [];
    
    for (const query of queries) {
      try {
        const response = await fetch(
          `https://openart.ai/api/explore?q=${encodeURIComponent(query)}&limit=15`,
          { headers: { "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)" } }
        );
        
        if (response.ok) {
          const data = await response.json();
          const items = (data.items || data.results || [])
            .filter((item: any) => {
              const prompt = item.prompt || item.text || "";
              return prompt.length > 30 && isRealisticPortrait(prompt);
            })
            .map((item: any) => {
              const prompt = item.prompt || item.text;
              const score = calculateRealisticScore(prompt);
              return {
                id: generateId(),
                prompt,
                imageUrl: item.image_url || item.imageUrl || "",
                sourceUrl: `https://openart.ai/discovery/${item.id || item._id}`,
                source: "openart",
                tags: ["openart", "realistic", "portrait"],
                category: "Realistic Portrait",
                score
              };
            })
            .filter((item: PromptResult) => item.score! > 0);
          
          allItems.push(...items);
        }
        await new Promise(r => setTimeout(r, 300));
      } catch (err) {
        console.error("OpenArt query error:", err);
      }
    }
    
    allItems.sort((a, b) => (b.score || 0) - (a.score || 0));
    console.log(`OpenArt: ${allItems.length} realistic results`);
    return allItems.slice(0, 20);
  } catch (error) {
    console.error("OpenArt error:", error);
    return [];
  }
}

// Fetch from Tensor.art with realistic filter
async function fetchTensorArt(): Promise<PromptResult[]> {
  try {
    console.log("Fetching from Tensor.art (realistic only)...");
    
    // Try with realistic tag
    const response = await fetch(
      "https://tensor.art/api/community/posts?category=hot&limit=100&tag=realistic",
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)" } }
    );
    
    if (!response.ok) {
      console.log(`Tensor.art failed: ${response.status}`);
      return [];
    }
    
    const data = await response.json();
    const posts = data.posts || data.items || data.data || [];
    
    const items = posts
      .filter((post: any) => {
        const prompt = post.prompt || post.description || "";
        return prompt.length > 30 && isRealisticPortrait(prompt);
      })
      .map((post: any) => {
        const prompt = post.prompt || post.description;
        const score = calculateRealisticScore(prompt);
        return {
          id: generateId(),
          prompt,
          imageUrl: post.image_url || post.imageUrl || post.cover || "",
          sourceUrl: `https://tensor.art/posts/${post.id}`,
          source: "tensorart",
          tags: ["tensorart", "realistic", "portrait"],
          category: "Realistic Portrait",
          score
        };
      })
      .filter((item: PromptResult) => item.score! > 0);
    
    items.sort((a: PromptResult, b: PromptResult) => (b.score || 0) - (a.score || 0));
    console.log(`Tensor.art: ${items.length} realistic results`);
    return items.slice(0, 20);
  } catch (error) {
    console.error("Tensor.art error:", error);
    return [];
  }
}

// Fetch from Lexica with realistic queries
async function fetchLexica(): Promise<PromptResult[]> {
  try {
    console.log("Fetching from Lexica (realistic only)...");
    const queries = [
      "photorealistic portrait photography 8k",
      "realistic woman portrait studio",
      "professional headshot cinematic",
      "raw photo portrait detailed skin",
      "film photography portrait realistic"
    ];
    const allItems: PromptResult[] = [];
    
    for (const query of queries) {
      try {
        const response = await fetch(
          `https://lexica.art/api/v1/search?q=${encodeURIComponent(query)}&limit=20`,
          { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" } }
        );
        
        if (response.ok) {
          const data = await response.json();
          const items = (data.images || [])
            .filter((img: any) => img.prompt && img.prompt.length > 30 && isRealisticPortrait(img.prompt))
            .map((img: any) => {
              const score = calculateRealisticScore(img.prompt);
              return {
                id: generateId(),
                prompt: img.prompt,
                imageUrl: img.src || img.srcSmall || "",
                sourceUrl: `https://lexica.art/prompt/${img.id}`,
                source: "lexica",
                tags: ["lexica", "realistic", "portrait"],
                category: "Realistic Portrait",
                score
              };
            })
            .filter((item: PromptResult) => item.score! > 0);
          
          allItems.push(...items);
        }
        await new Promise(r => setTimeout(r, 500));
      } catch (err) {
        console.error("Lexica query error:", err);
      }
    }
    
    allItems.sort((a, b) => (b.score || 0) - (a.score || 0));
    console.log(`Lexica: ${allItems.length} realistic results`);
    return allItems.slice(0, 25);
  } catch (error) {
    console.error("Lexica error:", error);
    return [];
  }
}

// Curated high-quality REALISTIC prompts only
function getCuratedPrompts(): PromptResult[] {
  const prompts = [
    {
      prompt: "Professional headshot portrait of a confident business executive, photorealistic, studio lighting, neutral background, sharp focus, wearing formal attire, looking directly at camera, 8k quality, detailed skin texture, raw photo",
      name: "Business Executive Portrait",
      description: "Professional corporate headshot style",
      tags: ["professional", "business", "headshot", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Cinematic portrait of an elegant woman in golden hour lighting, photorealistic, soft bokeh background, natural makeup, flowing hair, film grain, shot on 85mm lens, atmospheric mood, detailed skin pores, raw photography",
      name: "Golden Hour Cinematic",
      description: "Romantic cinematic style portrait",
      tags: ["cinematic", "golden hour", "elegant", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Fashion editorial portrait, photorealistic, high-end magazine style, dramatic lighting, bold colors, confident pose, professional model, natural skin texture, studio photography, 8k uhd, dslr quality",
      name: "Fashion Editorial",
      description: "High-end fashion magazine style",
      tags: ["fashion", "editorial", "magazine", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Vintage Hollywood glamour portrait, black and white photography, classic film star style, dramatic shadows, elegant jewelry, sophisticated hairstyle, timeless beauty, photorealistic, film grain, detailed face",
      name: "Vintage Hollywood",
      description: "Classic Hollywood glamour style",
      tags: ["vintage", "hollywood", "glamour", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Modern K-pop idol style portrait, photorealistic, flawless natural skin, vibrant colors, trendy hairstyle, youth fashion, studio lighting, high definition 8k, looking at camera, professional photography",
      name: "K-pop Idol Style",
      description: "Modern Korean idol aesthetic",
      tags: ["kpop", "idol", "trendy", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Artistic portrait with dramatic chiaroscuro lighting, photorealistic, renaissance inspired composition, rich colors, emotional expression, fine art photography, detailed skin texture, 8k resolution",
      name: "Renaissance Artistic",
      description: "Fine art renaissance inspired",
      tags: ["artistic", "renaissance", "dramatic", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Romantic wedding portrait, photorealistic, soft natural light, dreamy atmosphere, elegant white dress, beautiful flowers, emotional moment, fine art photography style, film grain, detailed fabric texture",
      name: "Wedding Portrait",
      description: "Romantic wedding photography",
      tags: ["wedding", "romantic", "elegant", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Traditional Asian beauty portrait, photorealistic, hanfu or hanbok costume, elegant hairstyle, cherry blossom background, soft natural lighting, cultural aesthetic, 8k detailed, film photography",
      name: "Traditional Asian Beauty",
      description: "Traditional East Asian style",
      tags: ["traditional", "asian", "cultural", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Street photography portrait, photorealistic, urban background, natural lighting, candid expression, bokeh city lights, raw photo style, detailed skin, 35mm film look, authentic mood",
      name: "Urban Street Portrait",
      description: "Authentic street photography style",
      tags: ["street", "urban", "candid", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Luxury beauty portrait, photorealistic, flawless skin with natural texture, high-end skincare advertisement style, soft studio lighting, dewy makeup, 8k ultra detailed, professional retouching",
      name: "Beauty Advertisement",
      description: "High-end beauty campaign style",
      tags: ["beauty", "luxury", "skincare", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Moody noir portrait, photorealistic, dramatic shadows and highlights, mysterious atmosphere, black and white with subtle tones, film noir inspired, detailed face, cinematic lighting",
      name: "Film Noir Portrait",
      description: "Mysterious noir style",
      tags: ["noir", "moody", "dramatic", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Natural outdoor portrait, photorealistic, golden sunlight, lush green nature background, relaxed expression, organic beauty, raw photo, detailed skin pores, 85mm lens bokeh",
      name: "Natural Outdoor Beauty",
      description: "Fresh outdoor photography",
      tags: ["outdoor", "natural", "sunlight", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Glamorous red carpet portrait, photorealistic, elegant evening gown, sparkling jewelry, professional makeup, paparazzi flash lighting, celebrity style, 8k detailed, sharp focus",
      name: "Red Carpet Glamour",
      description: "Celebrity event style",
      tags: ["glamour", "celebrity", "elegant", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Intimate close-up portrait, photorealistic, extreme detail on eyes and skin, shallow depth of field, emotional gaze, natural light from window, raw photography, pore level detail",
      name: "Intimate Close-up",
      description: "Detailed intimate portrait",
      tags: ["closeup", "intimate", "detailed", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Corporate LinkedIn headshot, photorealistic, professional attire, confident smile, clean background, perfect lighting, business casual, sharp focus, 8k quality, natural skin",
      name: "LinkedIn Professional",
      description: "Professional business headshot",
      tags: ["corporate", "linkedin", "professional", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Vintage 70s style portrait, photorealistic, warm color grading, retro fashion, feathered hair, soft focus glow, film grain texture, nostalgic mood, analog photography look",
      name: "Retro 70s Style",
      description: "Nostalgic vintage aesthetic",
      tags: ["vintage", "retro", "70s", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "High fashion model portrait, photorealistic, avant-garde styling, bold artistic makeup, dramatic studio lighting, Vogue magazine quality, 8k resolution, sharp details",
      name: "High Fashion Vogue",
      description: "Avant-garde fashion portrait",
      tags: ["fashion", "vogue", "artistic", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Soft romantic portrait, photorealistic, pastel color palette, gentle natural lighting, dreamy bokeh, delicate features, ethereal mood, fine art photography, detailed skin",
      name: "Soft Romantic",
      description: "Gentle romantic style",
      tags: ["romantic", "soft", "dreamy", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Athletic fitness portrait, photorealistic, dynamic pose, gym or outdoor setting, sweat glistening on skin, powerful expression, dramatic lighting, 8k detailed muscles and skin texture",
      name: "Fitness Athletic",
      description: "Dynamic fitness photography",
      tags: ["fitness", "athletic", "dynamic", "realistic"],
      category: "Realistic Portrait"
    },
    {
      prompt: "Minimalist portrait, photorealistic, clean white background, simple elegant styling, focus on natural beauty, soft even lighting, high key photography, 8k detailed face",
      name: "Minimalist Clean",
      description: "Clean minimalist aesthetic",
      tags: ["minimalist", "clean", "simple", "realistic"],
      category: "Realistic Portrait"
    }
  ];

  return prompts.map((p) => ({
    id: generateId(),
    prompt: p.prompt,
    imageUrl: "",
    sourceUrl: "curated",
    source: "curated",
    name: p.name,
    description: p.description,
    tags: [...p.tags, "curated"],
    category: p.category,
    score: calculateRealisticScore(p.prompt)
  }));
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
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

    const body = await req.json();
    const { sources = ["civitai"], limit = 30 } = body;

    console.log(`Fetching REALISTIC creative prompts from: ${sources.join(", ")}`);

    const allPrompts: PromptResult[] = [];

    // Fetch from each source in parallel
    const fetchPromises: Promise<PromptResult[]>[] = [];

    if (sources.includes("civitai") || sources.includes("all")) {
      fetchPromises.push(fetchCivitai());
    }
    if (sources.includes("openart") || sources.includes("all")) {
      fetchPromises.push(fetchOpenArt());
    }
    if (sources.includes("tensorart") || sources.includes("all")) {
      fetchPromises.push(fetchTensorArt());
    }
    if (sources.includes("lexica") || sources.includes("all")) {
      fetchPromises.push(fetchLexica());
    }
    if (sources.includes("curated") || sources.includes("all")) {
      fetchPromises.push(Promise.resolve(getCuratedPrompts()));
    }

    const results = await Promise.all(fetchPromises);
    results.forEach(r => allPrompts.push(...r));

    // Remove duplicates by prompt similarity
    const uniquePrompts = allPrompts.filter((p, index, self) =>
      index === self.findIndex(item => 
        item.prompt.substring(0, 100) === p.prompt.substring(0, 100)
      )
    );

    // Sort by realistic score (highest first)
    uniquePrompts.sort((a, b) => (b.score || 0) - (a.score || 0));

    console.log(`Total unique REALISTIC prompts: ${uniquePrompts.length}`);

    return new Response(
      JSON.stringify({
        success: true,
        prompts: uniquePrompts.slice(0, limit),
        total: uniquePrompts.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in fetch-creative-prompts:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
