import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Sanitize prompts to comply with Google content policies while keeping artistic intent
function sanitizePrompt(prompt: string): string {
  console.log('Original prompt length:', prompt.length);
  
  // List of explicit terms to remove/replace (case insensitive)
  const replacements: Record<string, string> = {
    // Explicit actions → softer equivalents
    'ghé sát tai': 'ghé gần',
    'đặt nhẹ nhàng lên đùi trong': 'đặt nhẹ trên vai',
    'luồn sâu hơn vào quần': 'đưa tay lên vai',
    'di chuyển bên trong quần': 'đặt trên vai',
    'mơn trớn': 'vỗ nhẹ',
    'hoạt động bên dưới': 'massage vai',
    
    // Explicit descriptions → artistic equivalents
    'bốc lửa': 'quyến rũ',
    'áo dây': 'áo thời trang',
    'đỏ bừng': 'đỏ mặt',
    'sung sướng': 'thoải mái',
    'kháng cự yếu ớt': 'ngạc nhiên',
    'mê đắm': 'chú ý',
    'đầu hàng': 'tin tưởng',
    
    // Keep medical/nurse context professional
    'kiểm tra': 'chăm sóc',
  };
  
  let sanitized = prompt;
  
  // Apply replacements
  for (const [explicit, safe] of Object.entries(replacements)) {
    const regex = new RegExp(explicit, 'gi');
    sanitized = sanitized.replace(regex, safe);
  }
  
  // Remove overly explicit panel descriptions but keep structure
  sanitized = sanitized.replace(/Speech:.*?"([^"]*?)"/g, (match, speech) => {
    // Keep speech bubbles but sanitize content
    const safeSpeech = speech
      .replace(/em muốn gì ở tôi/gi, 'làm sao giờ')
      .replace(/anh thích.*?chứ/gi, 'anh ổn chứ');
    return match.replace(speech, safeSpeech);
  });
  
  console.log('Sanitized prompt length:', sanitized.length);
  return sanitized;
}

// Use Grok AI to sanitize prompt when Gemini rejects content
async function sanitizePromptWithGrok(originalPrompt: string): Promise<string | null> {
  const GROK_API_KEY = Deno.env.get('GROK_API_KEY');
  if (!GROK_API_KEY) {
    console.error('GROK_API_KEY not configured');
    return null;
  }

  console.log('Using Grok AI to sanitize prompt...');
  
  try {
    const response = await fetch('https://api.x.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'grok-beta',
        messages: [
          {
            role: 'system',
            content: `You are a content sanitization AI. Your job is to rewrite manga/comic prompts to be appropriate and comply with content policies while preserving the artistic intent and storytelling.

RULES:
1. Remove all explicit adult content, sexual references, and inappropriate actions
2. Keep the manga/anime art style and visual descriptions
3. Preserve character emotions and story narrative
4. Replace inappropriate actions with professional equivalents (e.g., "medical examination" instead of explicit content)
5. Keep speech bubbles and dialogue but make them appropriate
6. Focus on artistic quality, character development, and storytelling
7. Maintain the same structure and format of the original prompt
8. Keep all technical requirements (panel layout, style, etc.)

Output ONLY the sanitized prompt, nothing else.`
          },
          {
            role: 'user',
            content: `Please sanitize this manga prompt while keeping its artistic and storytelling elements:\n\n${originalPrompt}`
          }
        ],
        temperature: 0.3,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Grok API error:', response.status, errorText);
      return null;
    }

    const data = await response.json();
    const sanitizedPrompt = data.choices?.[0]?.message?.content;
    
    if (sanitizedPrompt) {
      console.log('Prompt successfully sanitized by Grok AI');
      console.log('Sanitized prompt length:', sanitizedPrompt.length);
      return sanitizedPrompt;
    }
    
    return null;
    
  } catch (error) {
    console.error('Grok sanitization error:', error);
    return null;
  }
}

// Generate image using Grok AI as fallback (if available in future)
async function generateImageWithGrok(prompt: string): Promise<string | null> {
  // Note: As of now, Grok doesn't have a public image generation endpoint
  // This is a placeholder for future implementation
  console.log('Grok image generation not yet available');
  return null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { baseImage, stylePreset, styleDescription, prompt: textPrompt, width = 1024, height = 1024 } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Mode 1: Text-to-image generation (for manga panel creation)
    if (textPrompt && !baseImage) {
      console.log('Generating image from text prompt using Nano Banana 3 Pro');
      
      // Sanitize prompt to avoid content policy violations
      const sanitizedPrompt = sanitizePrompt(textPrompt);
      console.log('Prompt sanitized for content policy compliance');

      // Try with google/gemini-3-pro-image-preview first (higher quality)
      let modelUsed = 'google/gemini-3-pro-image-preview';
      let response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelUsed,
          messages: [
            {
              role: 'user',
              content: sanitizedPrompt
            }
          ],
          modalities: ['image', 'text']
        })
      });

      // If country restriction or error, fallback to gemini-2.5-flash-image-preview
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Primary model error:', response.status, errorText);
        
        // Check for content policy violation
        const isContentPolicyError = errorText.toLowerCase().includes('content') && 
                                      (errorText.toLowerCase().includes('policy') || 
                                       errorText.toLowerCase().includes('safety') ||
                                       errorText.toLowerCase().includes('blocked'));
        
        if (isContentPolicyError) {
          console.log('Content policy violation detected. Attempting Grok AI sanitization...');
          
          // Try to sanitize with Grok AI
          const grokSanitizedPrompt = await sanitizePromptWithGrok(textPrompt);
          
          if (grokSanitizedPrompt) {
            console.log('Retrying with Grok-sanitized prompt...');
            
            // Retry with sanitized prompt from Grok
            response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${LOVABLE_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: modelUsed,
                messages: [
                  {
                    role: 'user',
                    content: grokSanitizedPrompt
                  }
                ],
                modalities: ['image', 'text']
              })
            });
            
            if (response.ok) {
              const retryData = await response.json();
              const imageUrl = retryData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
              
              if (imageUrl) {
                console.log('Successfully generated image with Grok-sanitized prompt');
                return new Response(
                  JSON.stringify({ 
                    imageUrl,
                    modelUsed,
                    message: 'Image generated using AI-sanitized prompt for content safety',
                    sanitizedByGrok: true
                  }),
                  { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
                );
              }
            }
          }
          
          // If Grok sanitization failed or retry failed, return error
          console.log('Grok sanitization attempt failed or still violates policy');
          return new Response(
            JSON.stringify({ 
              error: 'Nội dung không phù hợp với chính sách của AI. Vui lòng điều chỉnh mô tả để tập trung vào nghệ thuật manga/anime và câu chuyện thay vì nội dung người lớn.',
              details: 'Content policy violation - automatic sanitization failed'
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // Handle rate limits and payment errors without fallback
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (response.status === 402) {
          return new Response(
            JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
            { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Check for country restriction - try fallback model
        if (errorText.includes('not available in your country') || response.status === 451) {
          console.log('Country restriction detected, falling back to gemini-2.5-flash-image-preview');
          modelUsed = 'google/gemini-2.5-flash-image-preview';
          
          response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: modelUsed,
              messages: [
                {
                  role: 'user',
                  content: sanitizedPrompt
                }
              ],
              modalities: ['image', 'text']
            })
          });

          if (!response.ok) {
            const fallbackErrorText = await response.text();
            console.error('Fallback model error:', response.status, fallbackErrorText);
            
            // Check for content policy violation in fallback
            const isContentPolicyError = fallbackErrorText.toLowerCase().includes('content') && 
                                          (fallbackErrorText.toLowerCase().includes('policy') || 
                                           fallbackErrorText.toLowerCase().includes('safety') ||
                                           fallbackErrorText.toLowerCase().includes('blocked'));
            
            if (isContentPolicyError) {
              console.log('Content policy violation in fallback model. Trying Grok sanitization...');
              
              // Try Grok sanitization for fallback model too
              const grokSanitizedPrompt = await sanitizePromptWithGrok(textPrompt);
              
              if (grokSanitizedPrompt) {
                console.log('Retrying fallback model with Grok-sanitized prompt...');
                
                response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
                  method: 'POST',
                  headers: {
                    'Authorization': `Bearer ${LOVABLE_API_KEY}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    model: modelUsed,
                    messages: [
                      {
                        role: 'user',
                        content: grokSanitizedPrompt
                      }
                    ],
                    modalities: ['image', 'text']
                  })
                });
                
                if (response.ok) {
                  const retryData = await response.json();
                  const imageUrl = retryData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
                  
                  if (imageUrl) {
                    console.log('Successfully generated with Grok-sanitized prompt on fallback model');
                    return new Response(
                      JSON.stringify({ 
                        imageUrl,
                        modelUsed,
                        message: 'Using standard quality model with AI-sanitized content',
                        sanitizedByGrok: true
                      }),
                      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
                    );
                  }
                }
              }
              
              console.log('Grok sanitization failed on fallback model');
              return new Response(
                JSON.stringify({ 
                  error: 'Nội dung không phù hợp với chính sách của AI. Vui lòng điều chỉnh mô tả để tập trung vào nghệ thuật manga/anime và câu chuyện thay vì nội dung người lớn.',
                  details: 'Content policy violation - automatic sanitization failed'
                }),
                { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
            
            if (response.status === 429) {
              return new Response(
                JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
                { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }
            if (response.status === 402) {
              return new Response(
                JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
                { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }

            return new Response(
              JSON.stringify({ 
                error: 'Image generation is not available in your region. Please try using a VPN or contact support.' 
              }),
              { status: 451, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        } else {
          throw new Error(`AI gateway error: ${response.status} ${errorText}`);
        }
      }

      const data = await response.json();
      const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

      if (!imageUrl) {
        throw new Error('No image URL in AI response');
      }

      console.log(`Image generated successfully using ${modelUsed}`);

      return new Response(
        JSON.stringify({ 
          imageUrl,
          modelUsed,
          message: modelUsed === 'google/gemini-2.5-flash-image-preview' 
            ? 'Using standard quality model due to regional restrictions' 
            : 'Using high quality Nano Banana 3 Pro model'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Mode 2: Image-to-image style transfer (existing functionality)
    if (!baseImage) {
      return new Response(
        JSON.stringify({ error: 'Base image or text prompt is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Construct style prompt based on preset
    let stylePrompt = styleDescription || '';
    if (stylePreset) {
      const styleDescriptions: Record<string, string> = {
        'van-gogh': 'impressionist style with bold brush strokes, vivid colors, and swirling patterns like Van Gogh',
        'anime': 'Japanese anime art style with clean lines, vibrant colors, and expressive features',
        'watercolor': 'soft watercolor painting style with flowing colors and gentle brush strokes',
        'oil-painting': 'classic oil painting with rich textures and deep colors',
        'sketch': 'pencil sketch style with cross-hatching and shading',
        'pop-art': 'pop art style with bold colors, high contrast, and graphic elements',
        'cyberpunk': 'cyberpunk style with neon colors, futuristic elements, and urban atmosphere',
        'vintage': 'vintage photo style with faded colors, film grain, and nostalgic feel'
      };
      stylePrompt = styleDescriptions[stylePreset] || stylePrompt;
    }

    const prompt = `Transform this image into a ${stylePrompt}. Create a quick preview version. Keep the composition similar but apply the artistic style clearly. Make it visually appealing as a thumbnail preview.`;

    console.log('Generating preview with prompt:', prompt);

    // Call Lovable AI for fast preview generation using gemini-2.5-flash-lite for speed
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-lite',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: prompt
              },
              {
                type: 'image_url',
                image_url: {
                  url: baseImage
                }
              }
            ]
          }
        ],
        modalities: ['image', 'text']
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Payment required. Please add credits to your workspace.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Check for country restriction error
      if (errorText.includes('not available in your country')) {
        return new Response(
          JSON.stringify({ error: 'Style preview generation is not available in your region. You can still apply styles directly without preview.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const previewImage = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!previewImage) {
      throw new Error('No preview image generated');
    }

    console.log('Preview generated successfully');

    return new Response(
      JSON.stringify({ previewImage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-style-preview:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
