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
    const { basePrompt, language = 'en' } = await req.json();

    if (!basePrompt) {
      return new Response(
        JSON.stringify({ error: 'Base prompt is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const languageInstruction = language === 'vi' 
      ? 'CRITICAL: All prompts MUST be in Vietnamese language. Generate Vietnamese text only.'
      : 'CRITICAL: All prompts MUST be in English language. Generate English text only.';

    const systemPrompt = `You are an expert creative director specialized in generating a COHERENT COLLECTION of detailed image prompts.
${languageInstruction}

CRITICAL COLLECTION COHERENCE REQUIREMENTS:
1. ALL 5 prompts MUST be variations of the SAME SCENE/LOCATION/SETTING
2. Keep CONSISTENT: same location, same time of day, same weather, same overall environment, same main subject
3. VARY ONLY these elements across the 5 prompts:
   - Camera angle (wide shot, medium shot, close-up, low angle, high angle)
   - Subject pose and position within the scene
   - Props and accessories placement
   - Specific framing and composition
   - Depth of field and focus points
   - Minor background details (while keeping overall environment same)

DETAILED PROMPT REQUIREMENTS:
1. Each prompt MUST be 2-3 times LONGER than the base prompt
2. Include detailed scene context: specific location details, exact time of day, precise weather conditions
3. Describe lighting in detail: direction, quality, color temperature, shadows, highlights
4. Specify camera technical details: focal length (e.g., 35mm, 85mm), aperture (e.g., f/1.8, f/5.6), angle
5. Include atmospheric elements: specific fog density, light particles, ambient effects
6. Detail color palette: exact colors with descriptors (burnt sienna, cool azure, warm honey gold)
7. Describe textures and materials: fabric weaves, surface finishes, material qualities
8. Add emotional mood and specific artistic style references

EXAMPLE COHERENT SET (if base prompt is "woman in a cafe"):
Prompt 1: "Wide establishing shot at 24mm, elegant woman sitting at vintage wooden table in cozy Parisian-style cafe, warm afternoon golden light streaming through large front windows at 4 PM, warm color palette with amber and cream tones..."
Prompt 2: "Medium shot at 50mm f/2.8, same woman at same table, now leaning forward with coffee cup in hands, same golden afternoon light creating soft shadows, focus on her contemplative expression..."
Prompt 3: "Close-up portrait at 85mm f/1.8, same woman same location, shallow depth of field focusing on her eyes, same warm lighting but from slight side angle, background cafe softly blurred..."
Prompt 4: "Low angle shot at 35mm, same scene same woman, camera positioned near table level looking up, same afternoon light creating dramatic rim lighting on hair..."
Prompt 5: "Over-the-shoulder shot at 50mm, same cafe same lighting, view past woman's shoulder toward cafe window, maintaining same warm afternoon ambiance and color palette..."

Generate exactly 5 variations maintaining this SAME SCENE coherence.
${languageInstruction}
Return ONLY a valid JSON array of 5 strings, no additional text or formatting.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Base prompt: "${basePrompt}"\n\nGenerate exactly 5 coherent variations in the SAME scene.` }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded, please try again later' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required, please add credits to your workspace' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('AI Gateway error:', response.status, errorText);
      throw new Error('AI Gateway error');
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content || '';

    // Parse the JSON array from AI response
    let variations: string[];
    try {
      // Try to extract JSON array from response
      const jsonMatch = aiResponse.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        variations = JSON.parse(jsonMatch[0]);
      } else {
        // Fallback: split by newlines and clean up
        variations = aiResponse
          .split('\n')
          .map((line: string) => line.trim())
          .filter((line: string) => line.length > 0 && !line.startsWith('[') && !line.startsWith(']'))
          .map((line: string) => line.replace(/^["'\-\d.)\s]+/, '').replace(/["',]+$/, ''))
          .filter((line: string) => line.length > 10);
      }
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      // Generate fallback variations
      variations = [
        `${basePrompt}, wide establishing shot at 24mm, golden hour lighting`,
        `${basePrompt}, medium shot at 50mm, same location, different angle`,
        `${basePrompt}, close-up at 85mm f/1.8, shallow depth of field`,
        `${basePrompt}, low angle shot at 35mm, dramatic perspective`,
        `${basePrompt}, over-the-shoulder composition, same environment`,
      ];
    }

    // Ensure exactly 5 variations
    const exactFiveVariations = variations.slice(0, 5);
    if (exactFiveVariations.length < 5) {
      // Pad with variations if less than 5
      while (exactFiveVariations.length < 5) {
        exactFiveVariations.push(`${basePrompt}, variation ${exactFiveVariations.length + 1} in same scene`);
      }
    }

    return new Response(
      JSON.stringify({ 
        variations: exactFiveVariations,
        original: basePrompt 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error generating prompt variations:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error',
        variations: [] 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
