import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.22.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const stylePreviewRequestSchema = z.object({
  baseImage: z.string().url().optional().nullable(),
  stylePreset: z.string().max(200).optional().nullable(),
  styleDescription: z.string().max(2000).optional().nullable(),
  prompt: z.string().max(5000, "Prompt cannot exceed 5000 characters").optional().nullable(),
  width: z.number().int().min(256, "Width must be at least 256px").max(2048, "Width cannot exceed 2048px").default(1024),
  height: z.number().int().min(256, "Height must be at least 256px").max(2048, "Height cannot exceed 2048px").default(1024),
  referenceImageUrl: z.string().url().optional().nullable(),
  characterLockEnabled: z.boolean().optional().default(false),
});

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
9. Ensure the final prompt is no longer than 900 characters.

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
    const sanitizedPrompt = data.choices?.[0]?.message?.content as string | undefined;
    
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

// Auto-fix prompt for image generation when previous attempt failed
async function autoFixPromptForImage(originalPrompt: string): Promise<string | null> {
  console.log('Auto-fixing prompt for image generation using Grok...');
  const grokSanitized = await sanitizePromptWithGrok(originalPrompt);
  let adjusted = grokSanitized || originalPrompt;

  // Hard cap to stay within Grok image prompt limit (~1024 chars)
  if (adjusted.length > 1000) {
    adjusted = adjusted.slice(0, 1000);
  }

  console.log('Auto-fixed prompt length:', adjusted.length);
  return adjusted;
}

// Generate image using Grok AI as fallback
async function generateImageWithGrok(prompt: string): Promise<{ imageUrl: string; revisedPrompt?: string } | null> {
  const GROK_API_KEY = Deno.env.get('GROK_API_KEY');
  if (!GROK_API_KEY) {
    console.error('GROK_API_KEY not configured');
    return null;
  }

  console.log('Generating image with Grok AI (grok-2-image model)...');
  
  try {
    const response = await fetch('https://api.x.ai/v1/images/generations', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'grok-2-image',
        prompt: prompt,
        n: 1,
        response_format: 'url'
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Grok image generation error:', response.status, errorText);
      return null;
    }

    const data = await response.json();
    const imageUrl = data.data?.[0]?.url;
    const revisedPrompt = data.data?.[0]?.revised_prompt;
    
    if (imageUrl) {
      console.log('Image successfully generated by Grok AI');
      return { imageUrl, revisedPrompt };
    }
    
    return null;
    
  } catch (error) {
    console.error('Grok image generation error:', error);
    return null;
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate input using zod schema
    const rawInput = await req.json();
    const validationResult = stylePreviewRequestSchema.safeParse(rawInput);
    
    if (!validationResult.success) {
      console.error('Input validation failed:', validationResult.error.errors);
      return new Response(JSON.stringify({ 
        error: 'Invalid input',
        details: validationResult.error.errors.map(e => e.message)
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { baseImage, stylePreset, styleDescription, prompt: textPrompt, width, height, referenceImageUrl, characterLockEnabled } = validationResult.data;
    
    // Check authorization
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get user
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check credit balance - direct query instead of RPC to avoid auth context issues
    const { data: creditData, error: creditError } = await supabase
      .from('user_credits')
      .select('total_credits, used_credits')
      .eq('user_id', user.id)
      .single();

    const creditBalance = creditData ? (creditData.total_credits - creditData.used_credits) : 0;
    console.log('Credit check for user', user.id, ':', creditBalance, 'credits available');

    if (creditError || creditBalance < 1) {
      console.log('Insufficient credits:', creditError?.message || `Balance: ${creditBalance}`);
      return new Response(
        JSON.stringify({ 
          error: 'Bạn đã hết credits. Vui lòng nạp thêm để tiếp tục sử dụng.',
          code: 'INSUFFICIENT_CREDITS',
          credits_required: 1,
          current_balance: creditBalance
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 }
      );
    }
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // Mode 1: Text-to-image generation (for manga panel creation or with reference image)
    if (textPrompt && !baseImage) {
      console.log('Generating image from text prompt', referenceImageUrl ? 'with reference image for character consistency' : '');
      
      // Sanitize prompt to avoid content policy violations
      const sanitizedPrompt = sanitizePrompt(textPrompt);
      console.log('Prompt sanitized for content policy compliance');

      // If reference image is provided, use multimodal approach for character consistency
      // If reference image is provided, use multimodal approach for character consistency
      if (referenceImageUrl) {
        console.log('Using reference image for strict character consistency...');
        
        // Build ultra-strict character consistency prompt based on Character Lock Mode
        const baseCharacterPrompt = `CRITICAL CHARACTER CONSISTENCY REQUIREMENTS:
You MUST preserve the EXACT character shown in the reference image with absolute precision.

MANDATORY PRESERVATION - NEVER MODIFY THESE:
1. Facial Structure: Preserve the complete facial structure including bone structure, facial proportions, facial ratios, and face shape. Do NOT alter facial vectors or reconstruct the face.
2. Facial Features: Keep exact eyes (color, shape, size), nose shape, mouth shape, eyebrows, chin, and all facial landmarks identical to the reference.
3. Skin: Maintain natural skin texture, realistic tone, original complexion, and authentic lighting quality. Preserve the skin's authentic appearance without artificial smoothing or makeup changes.
4. Hair: EXACT hairstyle, hair color, hair length, hair texture, and hair styling must match the reference precisely.
5. Expression & Eyes: Keep the natural gaze, eye expression style, and facial expression patterns consistent with the reference character.
6. Body Type: Preserve exact body proportions and physique from the reference.
7. Core Clothing: Maintain the fundamental clothing style and color scheme that defines the character.

TECHNICAL REQUIREMENTS:
- Do NOT change facial vectors or facial geometry
- Do NOT reconstruct or redraw the face
- Do NOT modify facial features or proportions
- Do NOT alter makeup or skin processing
- Keep skin texture natural, realistic, with original tone and lighting
- Skin must harmonize with the scene context while maintaining authentic appearance

WHAT YOU CAN VARY (based on prompt):
- Body pose and positioning
- Facial expression nuances (while keeping the character's natural expression style)
- Camera angle and framing
- Scene lighting and atmosphere (skin adapts naturally while keeping authentic tone)
- Background and environment
- Minor clothing accessories only if specified in prompt`;

        const characterConsistencyPrompt = characterLockEnabled 
          ? `${baseCharacterPrompt}

${sanitizedPrompt}

⚠️ ⚠️ ⚠️ CHARACTER LOCK MODE ACTIVATED ⚠️ ⚠️ ⚠️

ABSOLUTE CHARACTER PRESERVATION PROTOCOL:
This is MAXIMUM SECURITY CHARACTER LOCK. The character identity is NON-NEGOTIABLE and IMMUTABLE.

🔒 ULTRA-STRICT VALIDATION CHECKLIST:
✓ Face shape EXACTLY matches reference (100% match required)
✓ Eye color, shape, and size IDENTICAL to reference
✓ Nose structure PERFECTLY preserved
✓ Mouth and lip shape EXACTLY the same
✓ Eyebrow shape, thickness, and position UNCHANGED
✓ Skin tone PRECISELY matched (no variation allowed)
✓ Hair color, style, length IDENTICAL to reference
✓ Body proportions EXACTLY as in reference
✓ Facial features alignment and proportions PRESERVED
✓ ALL distinctive marks (moles, freckles, etc.) MAINTAINED

GENERATION CONSISTENCY REQUIREMENT:
If generating multiple images in a batch:
- ALL images MUST show the EXACT SAME character
- Facial features MUST be IDENTICAL across ALL variations
- Only background, pose, and scene should vary
- Character identity MUST remain UNCHANGED throughout the entire collection
- Each image should look like it's the SAME PERSON in different situations

REJECTION CRITERIA:
❌ If facial structure differs by more than 1%
❌ If skin tone varies noticeably
❌ If hair color or style changes
❌ If body proportions are altered
❌ If facial features are not PIXEL-PERFECT match
❌ If the character would not be recognized as the same person

CRITICAL: Before finalizing, ask yourself:
1. Would facial recognition software identify this as the SAME person?
2. Would this pass a "same person" test in a police lineup?
3. Could a family member instantly recognize this as the SAME character?
4. Is the similarity score 95%+ compared to reference?

If the answer to ANY of these is NO, REJECT the generation.

🎯 CONSISTENCY ACROSS BATCH:
Remember: This image may be part of a collection where ALL images must show the EXACT same character. Think of it like a photo shoot where the same model appears in multiple scenes - the person NEVER changes, only the setting does.

The character in the reference is your ANCHOR POINT. Every pixel of their identity must be preserved across ALL generated images.`
          : `${baseCharacterPrompt}

${sanitizedPrompt}

⚠️ HIGH CHARACTER CONSISTENCY MODE ⚠️

CONSISTENCY REQUIREMENTS:
- Maintain the same character identity from the reference image
- Preserve all facial features, hair, skin tone, and body proportions
- Ensure the character is clearly recognizable as the same person
- Keep core appearance elements identical
- Only vary pose, background, lighting, and scene elements

BATCH GENERATION NOTE:
If this is part of a collection, remember to keep the character CONSISTENT across all images. The person should look the same in every variation - same face, same features, same appearance - just in different situations.

CRITICAL REMINDER: The character in the reference image is the SAME EXACT PERSON in all generated images. Every facial feature, hair detail, skin tone, and core appearance element must remain IDENTICAL and consistent across all variations. The face, proportions, skin quality, and character identity are absolute constants that must never change.`;
        
        // Use image generation model that supports reference images - with fallback chain
        const fallbackModels = [
          'google/gemini-3-pro-image-preview',
          'google/gemini-2.5-flash-image-preview',
          'google/gemini-2.5-flash'
        ];
        
        let generatedImageUrl: string | null = null;
        let usedModel: string | null = null;
        let lastError: string | null = null;
        
        console.log('Reference image URL:', referenceImageUrl?.substring(0, 100) + '...');
        console.log('Character lock enabled:', characterLockEnabled);
        
        // Try each model in the fallback chain
        for (const modelToTry of fallbackModels) {
          console.log(`Attempting image generation with model: ${modelToTry}`);
          
          try {
            const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${LOVABLE_API_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: modelToTry,
                messages: [
                  {
                    role: 'user',
                    content: [
                      {
                        type: 'text',
                        text: characterConsistencyPrompt
                      },
                      {
                        type: 'image_url',
                        image_url: {
                          url: referenceImageUrl
                        }
                      }
                    ]
                  }
                ],
                modalities: ['image', 'text']
              })
            });

            if (response.status === 429) {
              console.log(`Model ${modelToTry} rate limited, trying next...`);
              lastError = 'Rate limit exceeded';
              // Log for admin awareness
              await supabase.from('feature_activity_logs').insert({
                feature_name: 'generate-style-preview',
                action: 'ai_rate_limit',
                status: 'warning',
                error_type: 'AI_RATE_LIMIT',
                error_message: `Model ${modelToTry} rate limited during image generation`,
                user_id: user.id,
              });
              continue;
            }
            
            if (response.status === 402) {
              // Payment required - notify admin and return error
              await supabase.from('feature_activity_logs').insert({
                feature_name: 'generate-style-preview',
                action: 'ai_quota_exhausted',
                status: 'error',
                error_type: 'AI_QUOTA_EXHAUSTED',
                error_message: 'AI Gateway quota exhausted - urgent attention needed',
                user_id: user.id,
              });
              
              // Notify admins
              const { data: adminIds } = await supabase.rpc('get_admin_user_ids');
              if (adminIds && adminIds.length > 0) {
                const notifications = adminIds.map((adminId: string) => ({
                  user_id: adminId,
                  type: 'system',
                  title: '🚨 AI Quota Exhausted',
                  message: 'AI Gateway quota exhausted in generate-style-preview. Please check workspace credits immediately.',
                }));
                await supabase.from('notifications').insert(notifications);
              }
              
              return new Response(
                JSON.stringify({ 
                  error: 'AI quota exhausted. Admin has been notified.',
                  code: 'AI_QUOTA_EXHAUSTED' 
                }),
                { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
            }

            if (!response.ok) {
              const errorText = await response.text();
              console.error(`Model ${modelToTry} error:`, response.status, errorText);
              lastError = errorText;
              continue; // Try next model
            }

            const data = await response.json();
            const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

            if (imageUrl) {
              generatedImageUrl = imageUrl;
              usedModel = modelToTry;
              console.log(`Successfully generated image with model: ${modelToTry}`);
              break; // Success, exit loop
            } else {
              console.log(`Model ${modelToTry} returned no image, trying next...`);
              lastError = 'No image in response';
            }
          } catch (err) {
            console.error(`Model ${modelToTry} exception:`, err);
            lastError = err instanceof Error ? err.message : String(err);
            continue; // Try next model
          }
        }

        // If all Lovable AI models failed, try Grok as final fallback
        if (!generatedImageUrl) {
          console.log('All Lovable AI models failed, trying Grok AI as final fallback...');
          
          // For Grok, we include the reference image instruction in the prompt
          const grokPromptWithReference = `${characterConsistencyPrompt}\n\nIMPORTANT: Create an image that matches the character described above with high fidelity.`;
          const grokResult = await generateImageWithGrok(grokPromptWithReference);
          
          if (grokResult?.imageUrl) {
            generatedImageUrl = grokResult.imageUrl;
            usedModel = 'grok-2-image';
            console.log('Successfully generated image with Grok AI fallback');
          }
        }

        if (generatedImageUrl && usedModel) {
          // Deduct credit after successful generation
          try {
            await supabase.rpc('deduct_credit', {
              _user_id: user.id,
              _amount: 1,
              _reference_id: null
            });
            console.log('Credit deducted successfully');
          } catch (creditError) {
            console.error('Failed to deduct credit:', creditError);
          }
          
          return new Response(
            JSON.stringify({
              imageUrl: generatedImageUrl,
              modelUsed: usedModel,
              message: 'Image generated with character reference',
              usedReference: true,
              fallbackUsed: usedModel !== 'google/gemini-3-pro-image-preview'
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // All models failed, fall through to text-only generation
        console.log('All models with reference image failed, falling back to text-only generation...');
        console.log('Last error:', lastError);
      }

      // Try Grok AI first (better for manga/comic content that might trigger policies)
      console.log('Attempting image generation with Grok AI (grok-2-image)...');
      console.log('GROK_API_KEY configured:', !!Deno.env.get('GROK_API_KEY'));
      
      let grokResult = null;
      let grokError = null;
      try {
        grokResult = await generateImageWithGrok(sanitizedPrompt);
      } catch (err) {
        grokError = err;
        console.error('Grok AI generation exception:', err);
      }
      
      if (grokResult?.imageUrl) {
        console.log('Successfully generated image with Grok AI');
        
        // Deduct credit after successful generation
        try {
          await supabase.rpc('deduct_credit', {
            _user_id: user.id,
            _amount: 1,
            _reference_id: null
          });
          console.log('Credit deducted successfully');
        } catch (creditError) {
          console.error('Failed to deduct credit:', creditError);
          // Continue anyway since image was generated
        }
        
        return new Response(
          JSON.stringify({ 
            imageUrl: grokResult.imageUrl,
            modelUsed: 'grok-2-image',
            message: 'Image generated using Grok AI',
            generatedByGrok: true,
            revisedPrompt: grokResult.revisedPrompt
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      console.log('Grok AI result:', grokResult ? 'returned but no imageUrl' : 'null', grokError ? `error: ${grokError}` : '');

      // If Grok fails, try Gemini as fallback
      console.log('Grok AI failed, falling back to Google Gemini...');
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

      // If error, try fallback Gemini model
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Primary model error:', response.status, errorText);
        
        // Check for content policy violation
        const isContentPolicyError = errorText.toLowerCase().includes('content') && 
                                      (errorText.toLowerCase().includes('policy') || 
                                       errorText.toLowerCase().includes('safety') ||
                                       errorText.toLowerCase().includes('blocked'));
        
        if (isContentPolicyError) {
          console.log('Content policy violation detected. Switching to Grok AI...');
          
          // Use Grok AI directly to generate image
          const grokResult = await generateImageWithGrok(sanitizedPrompt);
          
          if (grokResult?.imageUrl) {
            console.log('Successfully generated image with Grok AI');
            
            // Deduct credit after successful generation
            try {
              await supabase.rpc('deduct_credit', {
                _user_id: user.id,
                _amount: 1,
                _reference_id: null
              });
              console.log('Credit deducted successfully');
            } catch (creditError) {
              console.error('Failed to deduct credit:', creditError);
              // Continue anyway since image was generated
            }
            
            return new Response(
              JSON.stringify({ 
                imageUrl: grokResult.imageUrl,
                modelUsed: 'grok-2-image',
                message: 'Image generated using Grok AI (content adjusted for safety)',
                generatedByGrok: true,
                revisedPrompt: grokResult.revisedPrompt
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          
          // If Grok also failed, return error
          console.log('Grok AI generation also failed');
          return new Response(
            JSON.stringify({ 
              error: 'Prompt vi phạm chính sách nội dung hoặc bản quyền. Thử bỏ tên người nổi tiếng, thương hiệu và nội dung nhạy cảm.',
              error_type: 'content_policy',
              details: 'Both AI models failed to generate image due to content policy violation',
              suggestion: 'Sử dụng mô tả chung như "người phụ nữ trẻ" thay vì tên cụ thể. Tránh nội dung nhạy cảm, bạo lực.'
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // Handle rate limits and payment errors
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ 
              error: 'Hệ thống đang quá tải. Vui lòng thử lại sau 1-2 phút.',
              error_type: 'rate_limit',
              suggestion: 'Đợi 1-2 phút rồi thử lại, hoặc tạo từng ảnh một thay vì hàng loạt.'
            }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        if (response.status === 402) {
          return new Response(
            JSON.stringify({ 
              error: 'Không đủ credits. Vui lòng nạp thêm credits để tiếp tục.',
              error_type: 'credits',
              suggestion: 'Truy cập trang Nạp credits để mua thêm credits.'
            }),
            { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Only try fallback if it's a country restriction
        if (errorText.includes('not available in your country') || response.status === 451) {
          console.log('Country restriction, trying fallback Gemini model');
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
            console.error('Fallback Gemini model also failed:', response.status, fallbackErrorText);
            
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
          // Return structured error for other errors
          console.error('Both Grok and Gemini failed, returning structured error');
          return new Response(
            JSON.stringify({ 
              error: 'Không thể tạo ảnh. Hệ thống AI đang gặp sự cố.',
              error_type: 'unknown',
              details: `AI gateway error: ${response.status}`,
              suggestion: 'Vui lòng thử lại sau ít phút hoặc đơn giản hóa prompt.'
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
      }

      const data = await response.json();
      const imageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

      if (!imageUrl) {
        console.warn('No image URL in Gemini response, auto-fixing prompt and retrying with Grok...');
        const autoFixedPrompt = await autoFixPromptForImage(sanitizedPrompt);

        if (autoFixedPrompt) {
          const grokResult = await generateImageWithGrok(autoFixedPrompt);

          if (grokResult?.imageUrl) {
            console.log('Successfully generated image with Grok AI after auto-fixing prompt');
            
            // Deduct credit after successful generation
            try {
              await supabase.rpc('deduct_credit', {
                _user_id: user.id,
                _amount: 1,
                _reference_id: null
              });
              console.log('Credit deducted successfully');
            } catch (creditError) {
              console.error('Failed to deduct credit:', creditError);
              // Continue anyway since image was generated
            }
            
            return new Response(
              JSON.stringify({
                imageUrl: grokResult.imageUrl,
                modelUsed: 'grok-2-image',
                message: 'Image generated using Grok AI (auto-adjusted prompt)',
                generatedByGrok: true,
                revisedPrompt: grokResult.revisedPrompt,
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
            );
          }
        }

        console.warn('Auto-adjusted prompt still failed. Trying ultra-safe fallback prompt with Grok...');
        const safeFallbackPrompt =
          'Family-friendly manga-style illustration, two fully clothed characters talking in a public place, no physical contact, neutral expressions, safe content, high quality, clean background.';
        const grokSafeResult = await generateImageWithGrok(safeFallbackPrompt);

        if (grokSafeResult?.imageUrl) {
          console.log('Successfully generated image with Grok AI using safe fallback prompt');
          
          // Deduct credit after successful generation
          try {
            await supabase.rpc('deduct_credit', {
              _user_id: user.id,
              _amount: 1,
              _reference_id: null
            });
            console.log('Credit deducted successfully');
          } catch (creditError) {
            console.error('Failed to deduct credit:', creditError);
            // Continue anyway since image was generated
          }
          
          return new Response(
            JSON.stringify({
              imageUrl: grokSafeResult.imageUrl,
              modelUsed: 'grok-2-image',
              message: 'Image generated using Grok AI (safe fallback prompt)',
              generatedByGrok: true,
              revisedPrompt: grokSafeResult.revisedPrompt ?? safeFallbackPrompt,
              safeFallbackUsed: true,
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }

        return new Response(
          JSON.stringify({
            error: 'Không thể tạo ảnh. Vui lòng thử lại với mô tả khác.',
            code: 'AI_GENERATION_FAILED',
            details: 'AI models did not return a valid image URL even after multiple automatic prompt adjustments, including a safe fallback.',
            suggestion: 'Thử: Đơn giản hóa prompt, tránh tên người nổi tiếng hoặc nội dung nhạy cảm, hoặc thử lại sau ít phút.'
          }),
          { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      console.log(`Image generated successfully using ${modelUsed}`);

      // Deduct credit after successful generation
      try {
        await supabase.rpc('deduct_credit', {
          _user_id: user.id,
          _amount: 1,
          _reference_id: null
        });
        console.log('Credit deducted successfully');
      } catch (creditError) {
        console.error('Failed to deduct credit:', creditError);
        // Continue anyway since image was generated
      }

      return new Response(
        JSON.stringify({
          imageUrl,
          modelUsed,
          message:
            modelUsed === 'google/gemini-2.5-flash-image-preview'
              ? 'Using standard quality model due to regional restrictions'
              : 'Using high quality Nano Banana 3 Pro model',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Mode 2: Image-to-image style transfer (existing functionality)
    // When baseImage is provided, we do style transfer
    if (!baseImage) {
      return new Response(
        JSON.stringify({ error: 'Base image or text prompt is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // If reference image is provided with base image, use it as style reference
    let stylePrompt = styleDescription || '';
    
    if (referenceImageUrl) {
      console.log('Using reference image as style guide for image-to-image transfer');
      stylePrompt = `Apply the exact visual style, artistic characteristics, color palette, lighting, and overall aesthetic from the reference image to the base image. Preserve the composition and subject of the base image but adopt the style completely.`;
    } else if (stylePreset) {
      // Construct style prompt based on preset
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

    const prompt = referenceImageUrl 
      ? stylePrompt
      : `Transform this image into a ${stylePrompt}. Create a quick preview version. Keep the composition similar but apply the artistic style clearly. Make it visually appealing as a thumbnail preview.`;

    console.log('Generating preview with prompt:', prompt);

    // Build the content array for the API call
    const messageContent: any[] = [
      {
        type: 'text',
        text: prompt
      }
    ];

    // Add reference image first if provided (as style guide)
    if (referenceImageUrl) {
      messageContent.push({
        type: 'image_url',
        image_url: {
          url: referenceImageUrl
        }
      });
    }

    // Add base image (to be transformed)
    messageContent.push({
      type: 'image_url',
      image_url: {
        url: baseImage
      }
    });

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
            content: messageContent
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
      console.error('No preview image in AI response:', JSON.stringify(data));
      return new Response(
        JSON.stringify({
          error: 'AI không thể tạo preview. Thử với mô tả đơn giản hơn.',
          code: 'AI_GENERATION_FAILED',
          suggestion: 'Thử: Đơn giản hóa prompt hoặc thử lại sau ít phút.'
        }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Preview generated successfully');

    // Deduct credit after successful preview generation
    try {
      await supabase.rpc('deduct_credit', {
        _user_id: user.id,
        _amount: 1,
        _reference_id: null
      });
      console.log('Credit deducted successfully');
    } catch (creditError) {
      console.error('Failed to deduct credit:', creditError);
      // Continue anyway since preview was generated
    }

    return new Response(
      JSON.stringify({ previewImage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-style-preview:', error);
    
    // Get user ID for logging
    const authHeader = req.headers.get('Authorization');
    let userId = null;
    if (authHeader) {
      try {
        const token = authHeader.replace('Bearer ', '');
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload.sub;
      } catch {}
    }
    
    // Log error to database
    try {
      const supabaseAdmin = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );
      
      await supabaseAdmin.rpc('log_feature_activity', {
        _user_id: userId,
        _feature_name: 'generate-style-preview',
        _action: 'generate',
        _status: 'error',
        _error_type: 'unknown',
        _error_message: error instanceof Error ? error.message : 'Unknown error',
        _error_suggestion: 'Đã xảy ra lỗi. Vui lòng thử lại hoặc liên hệ hỗ trợ.',
        _prompt: null,
        _metadata: {}
      });
    } catch (logError) {
      console.error('Failed to log feature error:', logError);
    }
    
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    const isTimeout = errorMessage.toLowerCase().includes('timeout');
    const isRateLimit = errorMessage.includes('429') || errorMessage.toLowerCase().includes('rate limit');
    
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        error_type: isTimeout ? 'timeout' : isRateLimit ? 'rate_limit' : 'unknown',
        suggestion: isTimeout 
          ? 'Prompt quá dài hoặc phức tạp. Thử rút gọn prompt hoặc tạo lại.'
          : isRateLimit
            ? 'Hệ thống đang quá tải. Vui lòng thử lại sau 1-2 phút.'
            : 'Đã xảy ra lỗi. Vui lòng thử lại hoặc liên hệ hỗ trợ.'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
