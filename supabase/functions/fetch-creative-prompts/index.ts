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
}

// Keywords for portrait/character suitable prompts
const PORTRAIT_KEYWORDS = [
  'portrait', 'person', 'woman', 'man', 'girl', 'boy', 'face', 'human',
  'character', 'model', 'beauty', 'headshot', 'realistic', 'photorealistic',
  'cinematic portrait', 'fashion', 'elegant', 'glamour', 'professional'
];

const EXCLUDE_KEYWORDS = [
  'landscape', 'scenery', 'abstract', 'pattern', 'animal only',
  'building', 'architecture', 'food', 'car', 'robot only',
  'monster', 'no humans', 'nsfw', 'nude', 'naked'
];

function isPortraitPrompt(prompt: string): boolean {
  const lowerPrompt = prompt.toLowerCase();
  const hasExclude = EXCLUDE_KEYWORDS.some(k => lowerPrompt.includes(k));
  if (hasExclude) return false;
  return PORTRAIT_KEYWORDS.some(k => lowerPrompt.includes(k));
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
}

// Fetch from Civitai
async function fetchCivitai(): Promise<PromptResult[]> {
  try {
    console.log("Fetching from Civitai...");
    const response = await fetch(
      "https://civitai.com/api/v1/images?limit=50&sort=Most%20Reactions&period=Week&nsfw=None",
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)" } }
    );
    
    if (!response.ok) {
      console.log(`Civitai failed: ${response.status}`);
      return [];
    }
    
    const data = await response.json();
    const items = (data.items || [])
      .filter((img: CivitaiImage) => img.meta?.prompt && isPortraitPrompt(img.meta.prompt))
      .slice(0, 20)
      .map((img: CivitaiImage) => ({
        id: generateId(),
        prompt: img.meta!.prompt!,
        imageUrl: img.url,
        sourceUrl: img.url,
        source: "civitai",
        tags: ["civitai", "portrait"],
        category: "Portrait"
      }));
    
    console.log(`Civitai: ${items.length} results`);
    return items;
  } catch (error) {
    console.error("Civitai error:", error);
    return [];
  }
}

// Fetch from OpenArt
async function fetchOpenArt(): Promise<PromptResult[]> {
  try {
    console.log("Fetching from OpenArt...");
    const queries = ["portrait photography", "cinematic portrait", "fashion model"];
    const allItems: PromptResult[] = [];
    
    for (const query of queries) {
      try {
        const response = await fetch(
          `https://openart.ai/api/explore?q=${encodeURIComponent(query)}&limit=10`,
          { headers: { "User-Agent": "Mozilla/5.0 (compatible; TrendBot/1.0)" } }
        );
        
        if (response.ok) {
          const data = await response.json();
          const items = (data.items || data.results || [])
            .filter((item: any) => {
              const prompt = item.prompt || item.text || "";
              return prompt.length > 30 && isPortraitPrompt(prompt);
            })
            .map((item: any) => ({
              id: generateId(),
              prompt: item.prompt || item.text,
              imageUrl: item.image_url || item.imageUrl || "",
              sourceUrl: `https://openart.ai/discovery/${item.id || item._id}`,
              source: "openart",
              tags: ["openart", "portrait"],
              category: "Portrait"
            }));
          allItems.push(...items);
        }
        await new Promise(r => setTimeout(r, 300));
      } catch (err) {
        console.error("OpenArt query error:", err);
      }
    }
    
    console.log(`OpenArt: ${allItems.length} results`);
    return allItems.slice(0, 20);
  } catch (error) {
    console.error("OpenArt error:", error);
    return [];
  }
}

// Fetch from Tensor.art
async function fetchTensorArt(): Promise<PromptResult[]> {
  try {
    console.log("Fetching from Tensor.art...");
    const response = await fetch(
      "https://tensor.art/api/community/posts?category=hot&limit=50",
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
        return prompt.length > 30 && isPortraitPrompt(prompt);
      })
      .slice(0, 20)
      .map((post: any) => ({
        id: generateId(),
        prompt: post.prompt || post.description,
        imageUrl: post.image_url || post.imageUrl || post.cover || "",
        sourceUrl: `https://tensor.art/posts/${post.id}`,
        source: "tensorart",
        tags: ["tensorart", "portrait"],
        category: "Portrait"
      }));
    
    console.log(`Tensor.art: ${items.length} results`);
    return items;
  } catch (error) {
    console.error("Tensor.art error:", error);
    return [];
  }
}

// Fetch from Lexica
async function fetchLexica(): Promise<PromptResult[]> {
  try {
    console.log("Fetching from Lexica...");
    const queries = ["portrait photography", "cinematic portrait"];
    const allItems: PromptResult[] = [];
    
    for (const query of queries) {
      try {
        const response = await fetch(
          `https://lexica.art/api/v1/search?q=${encodeURIComponent(query)}&limit=15`,
          { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" } }
        );
        
        if (response.ok) {
          const data = await response.json();
          const items = (data.images || [])
            .filter((img: any) => img.prompt && img.prompt.length > 30 && isPortraitPrompt(img.prompt))
            .map((img: any) => ({
              id: generateId(),
              prompt: img.prompt,
              imageUrl: img.src || img.srcSmall || "",
              sourceUrl: `https://lexica.art/prompt/${img.id}`,
              source: "lexica",
              tags: ["lexica", "portrait"],
              category: "Portrait"
            }));
          allItems.push(...items);
        }
        await new Promise(r => setTimeout(r, 500));
      } catch (err) {
        console.error("Lexica query error:", err);
      }
    }
    
    console.log(`Lexica: ${allItems.length} results`);
    return allItems.slice(0, 20);
  } catch (error) {
    console.error("Lexica error:", error);
    return [];
  }
}

// Curated high-quality prompts
function getCuratedPrompts(): PromptResult[] {
  const prompts = [
    {
      prompt: "Professional headshot portrait of a confident business executive, studio lighting, neutral background, sharp focus, wearing formal attire, looking directly at camera, 8k quality",
      name: "Business Executive Portrait",
      description: "Professional corporate headshot style",
      tags: ["professional", "business", "headshot"],
      category: "Portrait"
    },
    {
      prompt: "Cinematic portrait of an elegant woman in golden hour lighting, soft bokeh background, natural makeup, flowing hair, film grain, shot on 85mm lens, atmospheric mood",
      name: "Golden Hour Cinematic",
      description: "Romantic cinematic style portrait",
      tags: ["cinematic", "golden hour", "elegant"],
      category: "Portrait"
    },
    {
      prompt: "Fashion editorial portrait, high-end magazine style, dramatic lighting, bold colors, confident pose, professional model, retouched skin, studio photography",
      name: "Fashion Editorial",
      description: "High-end fashion magazine style",
      tags: ["fashion", "editorial", "magazine"],
      category: "Portrait"
    },
    {
      prompt: "Vintage Hollywood glamour portrait, black and white, classic film star style, dramatic shadows, elegant jewelry, sophisticated hairstyle, timeless beauty",
      name: "Vintage Hollywood",
      description: "Classic Hollywood glamour style",
      tags: ["vintage", "hollywood", "glamour"],
      category: "Portrait"
    },
    {
      prompt: "Modern K-pop idol style portrait, flawless skin, vibrant colors, trendy hairstyle, youth fashion, studio lighting, high definition, looking at camera",
      name: "K-pop Idol Style",
      description: "Modern Korean idol aesthetic",
      tags: ["kpop", "idol", "trendy"],
      category: "Portrait"
    },
    {
      prompt: "Artistic portrait with dramatic chiaroscuro lighting, renaissance inspired, rich colors, painterly quality, emotional expression, fine art photography",
      name: "Renaissance Artistic",
      description: "Fine art renaissance inspired",
      tags: ["artistic", "renaissance", "dramatic"],
      category: "Artistic"
    },
    {
      prompt: "Superhero movie poster style portrait, epic lighting, dynamic pose, powerful expression, detailed costume, cinematic color grading, blockbuster aesthetic",
      name: "Superhero Style",
      description: "Epic superhero movie poster look",
      tags: ["superhero", "epic", "cinematic"],
      category: "Fantasy"
    },
    {
      prompt: "Anime-inspired real person portrait, large expressive eyes, soft features, pastel color palette, magical atmosphere, dreamy bokeh, kawaii aesthetic",
      name: "Anime Inspired",
      description: "Anime-style real person portrait",
      tags: ["anime", "kawaii", "dreamy"],
      category: "Anime"
    },
    {
      prompt: "Royal portrait in ornate palace setting, wearing crown and royal robes, regal pose, luxurious background, oil painting style, majestic lighting",
      name: "Royal Portrait",
      description: "Majestic royal portrait style",
      tags: ["royal", "majestic", "luxury"],
      category: "Fantasy"
    },
    {
      prompt: "Cyberpunk character portrait, neon lights reflection, futuristic city background, tech implants, holographic effects, rain atmosphere, blade runner style",
      name: "Cyberpunk Character",
      description: "Futuristic cyberpunk style",
      tags: ["cyberpunk", "futuristic", "neon"],
      category: "Cyberpunk"
    },
    {
      prompt: "Romantic wedding portrait, soft natural light, dreamy atmosphere, elegant dress, beautiful flowers, emotional moment, fine art photography style",
      name: "Wedding Portrait",
      description: "Romantic wedding photography",
      tags: ["wedding", "romantic", "elegant"],
      category: "Portrait"
    },
    {
      prompt: "Fantasy elf character portrait, pointed ears, ethereal beauty, forest background, magical lighting, detailed costume, mystical atmosphere",
      name: "Fantasy Elf",
      description: "Mystical fantasy elf character",
      tags: ["fantasy", "elf", "mystical"],
      category: "Fantasy"
    },
    {
      prompt: "Traditional Asian beauty portrait, hanfu or hanbok costume, elegant hairstyle, cherry blossom background, soft lighting, cultural aesthetic",
      name: "Traditional Asian Beauty",
      description: "Traditional East Asian style",
      tags: ["traditional", "asian", "cultural"],
      category: "Portrait"
    },
    {
      prompt: "Steampunk adventurer portrait, Victorian era costume, brass goggles, mechanical accessories, aged sepia tones, industrial background",
      name: "Steampunk Adventurer",
      description: "Victorian steampunk style",
      tags: ["steampunk", "victorian", "adventure"],
      category: "Fantasy"
    },
    {
      prompt: "Ethereal goddess portrait, flowing white fabric, divine lighting, heavenly clouds background, golden accents, serene expression, mythological beauty",
      name: "Ethereal Goddess",
      description: "Divine mythological portrait",
      tags: ["goddess", "ethereal", "divine"],
      category: "Fantasy"
    }
  ];

  return prompts.map((p, i) => ({
    id: generateId(),
    prompt: p.prompt,
    imageUrl: "",
    sourceUrl: "curated",
    source: "curated",
    name: p.name,
    description: p.description,
    tags: [...p.tags, "curated"],
    category: p.category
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
    const { sources = ["civitai"], limit = 20 } = body;

    console.log(`Fetching creative prompts from: ${sources.join(", ")}`);

    const allPrompts: PromptResult[] = [];

    // Fetch from each source in parallel
    const fetchPromises: Promise<PromptResult[]>[] = [];

    if (sources.includes("civitai")) {
      fetchPromises.push(fetchCivitai());
    }
    if (sources.includes("openart")) {
      fetchPromises.push(fetchOpenArt());
    }
    if (sources.includes("tensorart")) {
      fetchPromises.push(fetchTensorArt());
    }
    if (sources.includes("lexica")) {
      fetchPromises.push(fetchLexica());
    }
    if (sources.includes("curated")) {
      fetchPromises.push(Promise.resolve(getCuratedPrompts()));
    }

    const results = await Promise.all(fetchPromises);
    results.forEach(r => allPrompts.push(...r));

    // Remove duplicates by prompt
    const uniquePrompts = allPrompts.filter((p, index, self) =>
      index === self.findIndex(item => item.prompt === p.prompt)
    );

    console.log(`Total unique prompts: ${uniquePrompts.length}`);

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
