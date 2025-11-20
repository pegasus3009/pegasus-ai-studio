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

    const analysisPrompt = `Analyze this ${platform || 'social media'} ID card template image in EXTREME DETAIL. I need precise measurements and exact positions.

Provide a comprehensive JSON analysis with this EXACT structure:

{
  "backgroundDesign": {
    "primaryColor": "#hexcode",
    "secondaryColor": "#hexcode",
    "accentColor": "#hexcode",
    "gradientType": "linear/radial/none/solid",
    "gradientDirection": "describe direction"
  },
  "visualPatterns": "Detailed description of ALL decorative patterns, watermarks, geometric shapes, lines, borders. Include their positions and visual style.",
  "texture": "Precise description of background texture with details about intensity and visual effect",
  "designStyle": "Overall aesthetic style",
  "platformElements": "Platform-specific branding elements",
  "colors": {
    "primary": "#hexcode",
    "accent": "#hexcode", 
    "text": "#hexcode",
    "textSecondary": "#hexcode"
  },
  "recommendedPositions": {
    "photo": {
      "x": 0,
      "y": 0,
      "width": 0,
      "height": 0,
      "description": "Where profile photo should be placed"
    },
    "qrCode": {
      "x": 0,
      "y": 0,
      "size": 120,
      "description": "Optimal QR code position"
    },
    "textFields": {
      "full_name": {
        "x": 0,
        "y": 0,
        "fontSize": 24,
        "maxWidth": 300,
        "alignment": "left"
      },
      "username": {
        "x": 0,
        "y": 0,
        "fontSize": 16,
        "maxWidth": 250,
        "alignment": "left"
      },
      "title": {
        "x": 0,
        "y": 0,
        "fontSize": 14,
        "maxWidth": 250,
        "alignment": "left"
      },
      "email": {
        "x": 0,
        "y": 0,
        "fontSize": 12,
        "maxWidth": 250,
        "alignment": "left"
      },
      "phone": {
        "x": 0,
        "y": 0,
        "fontSize": 12,
        "maxWidth": 200,
        "alignment": "left"
      },
      "website": {
        "x": 0,
        "y": 0,
        "fontSize": 12,
        "maxWidth": 250,
        "alignment": "left"
      },
      "bio": {
        "x": 0,
        "y": 0,
        "fontSize": 12,
        "maxWidth": 300,
        "maxLines": 3,
        "alignment": "left"
      }
    }
  },
  "layoutAnalysis": "Overall layout description and recommendations",
  "suggestedPrompt": "A detailed, comprehensive prompt that could be used to recreate this exact template design with AI. Include all visual details: colors, gradients, patterns, textures, decorative elements, layout structure, and visual style. This prompt should be detailed enough for an AI to generate a similar looking background."
}

CRITICAL INSTRUCTIONS:
- Provide EXACT pixel coordinates by analyzing the image dimensions
- Suggest realistic font sizes (12-48px)
- Consider visual hierarchy - name largest, supporting info smaller
- Avoid overlapping positions
- Extract exact hex color codes from the design
- Consider decorative patterns when suggesting text positions
- All measurements in pixels relative to image dimensions`;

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
