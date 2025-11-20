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
    const { templateImageUrl, platform } = await req.json();
    
    if (!templateImageUrl) {
      return new Response(
        JSON.stringify({ error: 'Template image URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      console.error('LOVABLE_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'AI service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Analyzing template design with AI...');

    const analysisPrompt = `Analyze this ${platform || 'social media'} ID card template image in detail. Extract and describe:

1. **Background Design**: 
   - Color scheme (primary, secondary, accent colors with hex codes)
   - Gradient patterns (direction, color stops)
   - Texture details (smooth, grainy, pattern-based)
   
2. **Visual Patterns**:
   - Geometric shapes or decorative elements
   - Brand-specific patterns or watermarks
   - Layout structure and composition
   
3. **Design Style**:
   - Overall aesthetic (modern, minimalist, professional, creative)
   - Typography style hints
   - Visual hierarchy
   
4. **Platform-Specific Elements**:
   - Brand colors and styling
   - Logo placement suggestions
   - Icon styles

5. **Recommended Positions** (in pixels from top-left, assume 1200x1200 canvas):
   - Profile photo position and size (circular area)
   - QR code position and size
   - Name/title text positions
   
Please provide a detailed JSON response that can be used to recreate this design programmatically.`;

    // Call Lovable AI with vision model
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: analysisPrompt
              },
              {
                type: 'image_url',
                image_url: {
                  url: templateImageUrl
                }
              }
            ]
          }
        ],
        temperature: 0.3,
        max_tokens: 2000
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Lovable AI error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again in a moment.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'AI credits exhausted. Please contact support.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      return new Response(
        JSON.stringify({ error: 'Failed to analyze template', details: errorText }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const analysisText = data.choices?.[0]?.message?.content;
    
    if (!analysisText) {
      console.error('No analysis in response:', JSON.stringify(data));
      return new Response(
        JSON.stringify({ error: 'No analysis generated in response' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Template analysis completed');

    // Try to parse JSON from the analysis
    let structuredAnalysis = {};
    try {
      // Try to extract JSON from markdown code blocks
      const jsonMatch = analysisText.match(/```json\s*([\s\S]*?)\s*```/) || 
                       analysisText.match(/```\s*([\s\S]*?)\s*```/) ||
                       [null, analysisText];
      
      if (jsonMatch && jsonMatch[1]) {
        structuredAnalysis = JSON.parse(jsonMatch[1]);
      }
    } catch (e) {
      console.log('Could not parse structured JSON, using text analysis');
      structuredAnalysis = { rawAnalysis: analysisText };
    }

    return new Response(
      JSON.stringify({ 
        analysis: structuredAnalysis,
        rawAnalysis: analysisText,
        success: true 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in analyze-template-design:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
