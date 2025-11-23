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
    const { basePrompt, count = 5, language = 'en' } = await req.json();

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

    const systemPrompt = `You are a creative AI assistant specialized in generating diverse image prompt variations.
${languageInstruction}

Given a base prompt, generate ${Math.min(count, 10)} creative variations that explore different:
- Camera angles (close-up, wide shot, bird's eye view, low angle, etc.)
- Props and accessories
- Lighting conditions (golden hour, dramatic lighting, soft light, etc.)
- Color schemes and moods
- Compositions and framing
- Time of day and weather
- Artistic styles

Each variation should be creative yet maintain the core theme of the original prompt.
${languageInstruction}
Return ONLY a valid JSON array of strings, no additional text or formatting.

Example format:
["variation 1 prompt", "variation 2 prompt", "variation 3 prompt"]`;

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
          { role: 'user', content: `Base prompt: "${basePrompt}"\n\nGenerate ${Math.min(count, 10)} creative variations.` }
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
        `${basePrompt}, close-up shot, dramatic lighting`,
        `${basePrompt}, wide angle view, golden hour`,
        `${basePrompt}, bird's eye view, vibrant colors`,
        `${basePrompt}, low angle shot, moody atmosphere`,
        `${basePrompt}, macro perspective, soft focus`,
      ].slice(0, Math.min(count, 10));
    }

    // Ensure we have the requested number of variations
    const limitedVariations = variations.slice(0, Math.min(count, 10));

    return new Response(
      JSON.stringify({ 
        variations: limitedVariations,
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
