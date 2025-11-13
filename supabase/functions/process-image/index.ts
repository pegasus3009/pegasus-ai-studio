import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Parse request body with error handling
    let requestBody;
    try {
      requestBody = await req.json();
    } catch (parseError) {
      console.error('Failed to parse request body:', parseError);
      return new Response(
        JSON.stringify({ error: 'Yêu cầu không hợp lệ. Vui lòng thử lại.' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { imageUrl, operation, prompt, options, referenceImage, language, styleIntensity } = requestBody;
    console.log('Processing image:', { 
      operation, 
      hasPrompt: !!prompt, 
      options, 
      hasReference: !!referenceImage, 
      intensity: options?.intensity || styleIntensity, 
      blendStyles: options?.blendStyles,
      language: language || 'en'
    });

    // Validate required fields - imageUrl is optional for text-only operations
    const textOnlyOperations = ['suggest-metadata', 'generate-studio-suggestion', 'generate-studio-prompt'];
    const requiresImage = !textOnlyOperations.includes(operation);
    
    if (!operation || (requiresImage && !imageUrl)) {
      console.error('Missing required fields:', { hasImageUrl: !!imageUrl, hasOperation: !!operation, requiresImage });
      return new Response(
        JSON.stringify({ error: 'Thiếu thông tin bắt buộc. Vui lòng thử lại.' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Additional validation for style copy operations
    if ((operation === 'mimic-style' || operation === 'copy-style') && !referenceImage) {
      console.error('Missing reference image for style copy operation');
      return new Response(
        JSON.stringify({ error: 'Thiếu ảnh tham chiếu cho thao tác sao chép phong cách. Vui lòng tải ảnh tham chiếu.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check API key
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      console.error('LOVABLE_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Dịch vụ chưa được cấu hình. Vui lòng liên hệ quản trị viên.' }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Check authorization
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('Missing authorization header');
      return new Response(
        JSON.stringify({ error: 'Bạn cần đăng nhập để sử dụng chức năng này.' }), 
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Create Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Get user with error handling
    let user;
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        console.error('Failed to get user:', userError);
        return new Response(
          JSON.stringify({ error: 'Không thể xác thực người dùng. Vui lòng đăng nhập lại.' }), 
          {
            status: 401,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      user = userData.user;
    } catch (authError) {
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Lỗi xác thực. Vui lòng đăng nhập lại.' }), 
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Create Supabase client with service role key for admin operations
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Check credit balance
    const { data: creditBalance } = await supabaseClient.rpc('get_user_credit_balance', {
      _user_id: user.id
    });

    if (!creditBalance || creditBalance < 1) {
      return new Response(
        JSON.stringify({ 
          error: 'Insufficient credits. Please purchase more credits to continue.',
          credits_required: 1,
          current_balance: creditBalance || 0
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 }
      );
    }

    // Generate or edit image based on operation
    let aiPrompt = '';
    let content: any[] = [];

    if (operation === 'generate-studio-suggestion') {
      // Quick AI suggestion from basic prompt
      const targetLang = language === 'vi' ? 'Vietnamese' : 'English';
      const { gender, framing, backgroundFocus, hairstyle, body, quickPrompt, theme, context, location, action, outfit, emotion, style, additionalObjects } = requestBody.metadata || {};
      
      aiPrompt = `You are a professional photography prompt generator. Based on this user input, create a detailed, vivid prompt in ${targetLang} (150-250 words) for generating a beautiful portrait image.

User Input: "${quickPrompt || ''}"
Gender: ${gender || 'any'}
Framing: ${framing || 'portrait'}
${backgroundFocus ? `Background: ${backgroundFocus}` : ''}
${hairstyle ? `Hairstyle: ${hairstyle}` : ''}
${body ? `Body Type: ${body}` : ''}
${theme ? `Theme: ${theme}` : ''}
${context ? `Context: ${context}` : ''}
${location ? `Location: ${location}` : ''}
${action ? `Action: ${action}` : ''}
${outfit ? `Outfit: ${outfit}` : ''}
${emotion ? `Emotion: ${emotion}` : ''}
${style ? `Style: ${style}` : ''}
${additionalObjects ? `Additional Objects: ${additionalObjects} - IMPORTANT: These objects/people/pets should be naturally integrated and harmoniously blended with the main subject, appearing as if they naturally belong in the scene. Position them appropriately based on context.` : ''}

Generate a compelling, detailed AI image generation prompt that describes:
- Specific composition and camera angle
- Detailed lighting and atmosphere
- Rich background details
- Pose and expression
- Colors and mood
- Artistic style and quality markers
${additionalObjects ? '- Natural integration and harmonious positioning of additional objects/people/pets with the main subject' : ''}

Make it creative, professional, and suitable for AI image generation. Write in ${targetLang}.`;

      const suggestionResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [{ role: 'user', content: aiPrompt }]
        })
      });

      if (!suggestionResponse.ok) {
        return new Response(
          JSON.stringify({ error: 'Không thể tạo gợi ý. Vui lòng thử lại.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const suggestionData = await suggestionResponse.json();
      const prompt = suggestionData.choices?.[0]?.message?.content?.trim() || '';

      // Deduct 1 credit
      await supabaseClient.rpc('deduct_credit', { _user_id: user.id, _amount: 1 });
      const { data: newBalance } = await supabaseClient.rpc('get_user_credit_balance', { _user_id: user.id });

      return new Response(
        JSON.stringify({ prompt, creditsRemaining: newBalance || 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (operation === 'generate-studio-prompt') {
      // AI analyzes face image + metadata to create detailed prompt
      const targetLang = language === 'vi' ? 'Vietnamese' : 'English';
      const { gender, framing, backgroundFocus, hairstyle, body, quickPrompt, theme, context, location, action, outfit, emotion, removeObjects, additionalObjects, replaceObjects, replaceWith, preserveFace, detectedFaces, editMode } = requestBody.metadata || {};
      
      // Build prompt based on editMode
      if (editMode === 'remove') {
        // Mode: Remove objects only, keep everything else
        aiPrompt = `You are an expert AI image editing prompt generator. Analyze this image and create a detailed prompt in ${targetLang} (200-400 words) for REMOVING SPECIFIC OBJECTS while preserving everything else.

🔒 CRITICAL PRESERVATION RULES:
- PRESERVE ALL PEOPLE in the image exactly as they are (facial features, expressions, poses, positions, clothing)
- PRESERVE the basic background/scene/context
- ONLY REMOVE: ${removeObjects || 'specified objects'}

${detectedFaces && detectedFaces.length > 0 ? `
Detected People (ALL MUST BE PRESERVED):
${detectedFaces.map((face: any, idx: number) => 
  `Person ${idx + 1}: Position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}), Size: ${Math.round(face.box.width)}x${Math.round(face.box.height)} - 🔒 MUST PRESERVE`
).join('\n')}
` : ''}

User Request:
${quickPrompt ? `- Additional instructions: ${quickPrompt}` : ''}

🗑️ OBJECTS TO REMOVE:
${removeObjects}

Generate a detailed editing prompt that:
1. Explicitly preserves all ${detectedFaces?.length || 'detected'} people unchanged
2. Removes only the specified objects
3. Naturally fills removed spaces with appropriate background elements matching the original style
4. Maintains lighting, perspective, and photographic realism
5. Keeps the original scene composition and atmosphere

Write in ${targetLang}.`;
      } else if (editMode === 'add') {
        // Mode: Add objects only, keep everything else
        aiPrompt = `You are an expert AI image editing prompt generator. Analyze this image and create a detailed prompt in ${targetLang} (200-400 words) for ADDING SPECIFIC OBJECTS while preserving everything else.

🔒 CRITICAL PRESERVATION RULES:
- PRESERVE ALL PEOPLE in the image exactly as they are (facial features, expressions, poses, positions, clothing)
- PRESERVE the basic background/scene/context
- ONLY ADD: ${additionalObjects || 'specified objects'}

${detectedFaces && detectedFaces.length > 0 ? `
Detected People (ALL MUST BE PRESERVED):
${detectedFaces.map((face: any, idx: number) => 
  `Person ${idx + 1}: Position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}), Size: ${Math.round(face.box.width)}x${Math.round(face.box.height)} - 🔒 MUST PRESERVE`
).join('\n')}
` : ''}

User Request:
${quickPrompt ? `- Additional instructions: ${quickPrompt}` : ''}

➕ OBJECTS TO ADD:
${additionalObjects}

Generate a detailed editing prompt that:
1. Explicitly preserves all ${detectedFaces?.length || 'detected'} people unchanged
2. Adds the specified objects naturally to the scene
3. Positions new objects with proper scale, lighting, perspective, and depth
4. Integrates additions seamlessly so they look like part of the original photo
5. Maintains the original scene atmosphere and photographic realism

Write in ${targetLang}.`;
      } else if (editMode === 'replace') {
        // Mode: Replace specific objects/people
        const preservedPeople = detectedFaces?.filter((f: any) => f.preserved) || [];
        const modifiablePeople = detectedFaces?.filter((f: any) => !f.preserved) || [];
        
        aiPrompt = `You are an expert AI image editing prompt generator. Analyze this image and create a detailed prompt in ${targetLang} (200-400 words) for REPLACING SPECIFIC OBJECTS/PEOPLE while preserving others.

🔒 CRITICAL PRESERVATION RULES:
${preservedPeople.length > 0 ? `- PRESERVE ${preservedPeople.length} selected people exactly as they are` : '- PRESERVE the basic background/scene/context'}
- REPLACE: ${replaceObjects || 'specified objects/people'}
- WITH: ${replaceWith || 'new objects/people'}

${preservedPeople.length > 0 ? `
Preserved People (CANNOT CHANGE):
${preservedPeople.map((face: any, idx: number) => 
  `Person ${idx + 1}: Position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}), Size: ${Math.round(face.box.width)}x${Math.round(face.box.height)} - 🔒 MUST PRESERVE`
).join('\n')}
` : ''}

${modifiablePeople.length > 0 ? `
Modifiable/Replaceable People:
${modifiablePeople.map((face: any, idx: number) => 
  `Person ${idx + 1}: Position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}), Size: ${Math.round(face.box.width)}x${Math.round(face.box.height)} - ✏️ Can be replaced`
).join('\n')}
` : ''}

User Request:
${quickPrompt ? `- Additional instructions: ${quickPrompt}` : ''}

🔄 REPLACEMENT DETAILS:
- Replace: ${replaceObjects}
- With: ${replaceWith}

Generate a detailed editing prompt that:
1. Explicitly preserves the selected people unchanged (if any)
2. Replaces only the specified objects/people with the new ones
3. Maintains photographic realism and natural integration
4. Matches lighting, perspective, and style of the original image
5. Keeps the background/scene context intact

Write in ${targetLang}.`;
      } else if (editMode === 'remix' || (!editMode && !preserveFace)) {
        // Mode: Full creative remix (original behavior)
        aiPrompt = `You are an expert AI portrait prompt generator. Analyze this face image and the user's preferences to create a comprehensive, vivid prompt in ${targetLang} (200-400 words) for generating a beautiful, professional portrait.

User Preferences:
- Gender: ${gender || 'any'}
- Framing: ${framing || 'portrait'}
${backgroundFocus ? `- Background Focus: ${backgroundFocus}` : ''}
${hairstyle ? `- Hairstyle: ${hairstyle}` : ''}
${body ? `- Body Type: ${body}` : ''}
${quickPrompt ? `- Quick Idea: ${quickPrompt}` : ''}

Detailed Description:
${theme ? `- Theme: ${theme}` : ''}
${context ? `- Context: ${context}` : ''}
${location ? `- Location: ${location}` : ''}
${action ? `- Action: ${action}` : ''}
${outfit ? `- Outfit: ${outfit}` : ''}
${emotion ? `- Emotion: ${emotion}` : ''}

${removeObjects ? `- Remove these objects: ${removeObjects}` : ''}
${additionalObjects ? `- Additional Objects/People/Pets: ${additionalObjects}

CRITICAL INSTRUCTION FOR ADDITIONAL OBJECTS:
The additional objects/people/pets must be naturally integrated into the scene in a harmonious, realistic way:
- Position them appropriately based on the context (beside, behind, in front, interacting with the main subject)
- Ensure proper scale, perspective, and spatial relationships
- Match lighting, shadows, and color tones to create visual coherence
- Make interactions feel natural and believable
- Blend seamlessly so it looks like they were always part of the original scene
- Consider depth of field and focus to maintain photographic realism` : ''}

Based on the face in the image and user preferences, generate a detailed, rich prompt that includes:
1. Subject description (keeping their face identity)
2. Specific pose and expression
3. Detailed outfit/clothing
4. Background and environment details
5. Lighting setup and atmosphere
6. Camera angle and composition
7. Color palette and mood
8. Artistic style and quality markers
${additionalObjects ? '9. Natural, harmonious integration of additional objects/people/pets with proper positioning, scale, lighting, and interactions' : ''}

Be specific, creative, and professional. Write in ${targetLang}. The result should be a complete AI image generation prompt.`;
      } else if (preserveFace) {
        const faceInfo = detectedFaces && detectedFaces.length > 0 
          ? `Detected ${detectedFaces.length} people in the image. ${detectedFaces.filter((f: any) => f.preserved).length} should be preserved exactly as they are.`
          : 'All people in the image should be preserved.';
        
        // Mode: Lock all characters or specific ones, only add/remove objects
        aiPrompt = `You are an expert AI image editing prompt generator. Analyze this image and create a detailed prompt in ${targetLang} (200-400 words) for editing the image while PRESERVING SELECTED PEOPLE.

🔒 CRITICAL PRESERVATION RULE:
${faceInfo}
${detectedFaces && detectedFaces.length > 0 ? `
Face Detection Data:
${detectedFaces.map((face: any, idx: number) => 
  `Person ${idx + 1}: Position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}), Size: ${Math.round(face.box.width)}x${Math.round(face.box.height)} - ${face.preserved ? '🔒 MUST PRESERVE' : '✏️ Can modify'}`
).join('\n')}
` : ''}

For people marked to PRESERVE:
- Keep their exact facial features, expressions, poses
- Maintain their positions, clothing, and appearance
- Do not alter their facial identities or features
- Treat them as sacred and unchangeable

User Preferences:
${quickPrompt ? `- Quick Idea: ${quickPrompt}` : ''}

Detailed Description:
${theme ? `- Theme: ${theme}` : ''}
${context ? `- Context: ${context}` : ''}
${location ? `- Location: ${location}` : ''}
${action ? `- Action for people: ${action}` : ''}
${outfit ? `- Outfit changes: ${outfit}` : ''}
${emotion ? `- Emotion: ${emotion}` : ''}

${removeObjects ? `🗑️ REMOVE THESE OBJECTS (NOT PRESERVED PEOPLE):
${removeObjects}

IMPORTANT: Only remove the specified non-human objects/animals/items or people not marked for preservation. Keep all preserved people unchanged. Naturally fill the space where removed objects were with appropriate background elements.` : ''}

${additionalObjects ? `➕ ADD THESE OBJECTS/ELEMENTS:
${additionalObjects}

IMPORTANT: Add these objects/animals/items to the scene naturally. Position them harmoniously with proper scale, lighting, and perspective.` : ''}

Generate a detailed editing prompt that:
1. Explicitly states which people to preserve based on the detection data
2. Describes keeping the background/context (unless location change requested)
3. Details what to remove (if specified)
4. Details what to add (if specified)
5. Describes lighting and atmosphere adjustments
6. Maintains photographic realism and natural integration

Write in ${targetLang}. The prompt should be clear about which people are locked and preserved.`;
      } else {
        // Mode: Standard portrait generation (can be 1 person focus)
        aiPrompt = `You are an expert AI portrait prompt generator. Analyze this face image and the user's preferences to create a comprehensive, vivid prompt in ${targetLang} (200-400 words) for generating a beautiful, professional portrait.

User Preferences:
- Gender: ${gender || 'any'}
- Framing: ${framing || 'portrait'}
${backgroundFocus ? `- Background Focus: ${backgroundFocus}` : ''}
${hairstyle ? `- Hairstyle: ${hairstyle}` : ''}
${body ? `- Body Type: ${body}` : ''}
${quickPrompt ? `- Quick Idea: ${quickPrompt}` : ''}

Detailed Description:
${theme ? `- Theme: ${theme}` : ''}
${context ? `- Context: ${context}` : ''}
${location ? `- Location: ${location}` : ''}
${action ? `- Action: ${action}` : ''}
${outfit ? `- Outfit: ${outfit}` : ''}
${emotion ? `- Emotion: ${emotion}` : ''}

${removeObjects ? `- Remove these objects: ${removeObjects}` : ''}
${additionalObjects ? `- Additional Objects/People/Pets: ${additionalObjects}

CRITICAL INSTRUCTION FOR ADDITIONAL OBJECTS:
The additional objects/people/pets must be naturally integrated into the scene in a harmonious, realistic way:
- Position them appropriately based on the context (beside, behind, in front, interacting with the main subject)
- Ensure proper scale, perspective, and spatial relationships
- Match lighting, shadows, and color tones to create visual coherence
- Make interactions feel natural and believable
- Blend seamlessly so it looks like they were always part of the original scene
- Consider depth of field and focus to maintain photographic realism` : ''}

Based on the face in the image and user preferences, generate a detailed, rich prompt that includes:
1. Subject description (keeping their face identity)
2. Specific pose and expression
3. Detailed outfit/clothing
4. Background and environment details
5. Lighting setup and atmosphere
6. Camera angle and composition
7. Color palette and mood
8. Artistic style and quality markers
${additionalObjects ? '9. Natural, harmonious integration of additional objects/people/pets with proper positioning, scale, lighting, and interactions' : ''}

Be specific, creative, and professional. Write in ${targetLang}. The result should be a complete AI image generation prompt.`;
      }

      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];

      const promptResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages: [{ role: 'user', content }]
        })
      });

      if (!promptResponse.ok) {
        return new Response(
          JSON.stringify({ error: 'Không thể tạo prompt. Vui lòng thử lại.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const promptData = await promptResponse.json();
      const prompt = promptData.choices?.[0]?.message?.content?.trim() || '';

      // Deduct 1 credit
      await supabaseClient.rpc('deduct_credit', { _user_id: user.id, _amount: 1 });
      const { data: newBalance } = await supabaseClient.rpc('get_user_credit_balance', { _user_id: user.id });

      return new Response(
        JSON.stringify({ prompt, creditsRemaining: newBalance || 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (operation === 'create-studio-images') {
      // Generate 1 or 3 images using face image + prompt
      const count = requestBody.count || 1;
      const preserveFace = requestBody.metadata?.preserveFace;
      const detectedFaces = requestBody.metadata?.detectedFaces;
      const editMode = requestBody.metadata?.editMode;
      const images: string[] = [];

      for (let i = 0; i < count; i++) {
        let createPrompt;
        
        if (editMode === 'remove' || editMode === 'add') {
          // For remove/add modes: Strict preservation of all people
          const modeDesc = editMode === 'remove' ? 'OBJECT REMOVAL' : 'OBJECT ADDITION';
          createPrompt = `${prompt}

🔒 ABSOLUTE CRITICAL RULE - ${modeDesc} ONLY:
This is a ${modeDesc} operation. You MUST:
- PRESERVE ALL ${detectedFaces?.length || ''} people exactly as they are (facial features, expressions, poses, positions, clothing)
- PRESERVE the basic background/scene/context
- ${editMode === 'remove' ? 'ONLY REMOVE the specified objects, naturally filling spaces' : 'ONLY ADD the specified objects, positioning them naturally'}
- DO NOT alter, modify, or recreate any people in the image
- Maintain photographic realism and natural integration

This is an EDITING operation, not a recreation. Keep all people unchanged.`;
        } else if (editMode === 'replace') {
          // For replace mode: Preserve selected, modify specified
          const preservedCount = detectedFaces?.filter((f: any) => f.preserved).length || 0;
          const modifiableCount = (detectedFaces?.length || 0) - preservedCount;
          
          createPrompt = `${prompt}

🔒 ABSOLUTE CRITICAL RULE - SELECTIVE REPLACEMENT:
${preservedCount > 0 ? `PRESERVE THESE ${preservedCount} PEOPLE:
${detectedFaces
  ?.filter((f: any) => f.preserved)
  .map((face: any) => 
    `- Person at position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}): Keep their exact facial features, expression, pose, clothing UNCHANGED`
  ).join('\n') || ''}

` : ''}${modifiableCount > 0 ? `REPLACE/MODIFY THESE ${modifiableCount} PEOPLE:
${detectedFaces
  ?.filter((f: any) => !f.preserved)
  .map((face: any) => 
    `- Person at position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}): Can be replaced as specified`
  ).join('\n') || ''}` : ''}

This is a SELECTIVE REPLACEMENT operation. Treat preserved people as completely locked and unchangeable.`;
        } else if (preserveFace && detectedFaces && detectedFaces.length > 0) {
          // Legacy: Lock specific people based on detection
          const preservedCount = detectedFaces.filter((f: any) => f.preserved).length;
          const modifiableCount = detectedFaces.length - preservedCount;
          
          createPrompt = `${prompt}

🔒 ABSOLUTE CRITICAL RULE - SELECTIVE CHARACTER PRESERVATION:
This image contains ${detectedFaces.length} detected people. You MUST handle them as follows:

PRESERVE THESE ${preservedCount} PEOPLE (marked with 🔒):
${detectedFaces
  .filter((f: any) => f.preserved)
  .map((face: any, idx: number) => 
    `- Person at position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}): Keep their exact facial features, expression, pose, clothing, and position UNCHANGED`
  ).join('\n')}

${modifiableCount > 0 ? `CAN MODIFY THESE ${modifiableCount} PEOPLE (marked with ✏️):
${detectedFaces
  .filter((f: any) => !f.preserved)
  .map((face: any, idx: number) => 
    `- Person at position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}): Can be modified or removed as described in the prompt`
  ).join('\n')}` : ''}

DO NOT:
- Change the facial identity of preserved people
- Alter the position or pose of preserved people
- Remove preserved people from the image
- Add new people unless explicitly specified

DO modify:
- Objects/animals/items as specified
- Background/environment as described
- Lighting and atmosphere as needed
- Only the people marked as modifiable

This is a SELECTIVE EDITING operation. Treat preserved people as completely locked and unchangeable.`;
        } else if (preserveFace) {
          // Lock specific people based on detection
          const preservedCount = detectedFaces.filter((f: any) => f.preserved).length;
          const modifiableCount = detectedFaces.length - preservedCount;
          
          createPrompt = `${prompt}

🔒 ABSOLUTE CRITICAL RULE - SELECTIVE CHARACTER PRESERVATION:
This image contains ${detectedFaces.length} detected people. You MUST handle them as follows:

PRESERVE THESE ${preservedCount} PEOPLE (marked with 🔒):
${detectedFaces
  .filter((f: any) => f.preserved)
  .map((face: any, idx: number) => 
    `- Person at position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}): Keep their exact facial features, expression, pose, clothing, and position UNCHANGED`
  ).join('\n')}

${modifiableCount > 0 ? `CAN MODIFY THESE ${modifiableCount} PEOPLE (marked with ✏️):
${detectedFaces
  .filter((f: any) => !f.preserved)
  .map((face: any, idx: number) => 
    `- Person at position (${Math.round(face.box.x)}, ${Math.round(face.box.y)}): Can be modified or removed as described in the prompt`
  ).join('\n')}` : ''}

DO NOT:
- Change the facial identity of preserved people
- Alter the position or pose of preserved people
- Remove preserved people from the image
- Add new people unless explicitly specified

DO modify:
- Objects/animals/items as specified
- Background/environment as described
- Lighting and atmosphere as needed
- Only the people marked as modifiable

This is a SELECTIVE EDITING operation. Treat preserved people as completely locked and unchangeable.`;
        } else if (preserveFace) {
          // Lock all people mode (fallback when no detection data)
          createPrompt = `${prompt}

🔒 ABSOLUTE CRITICAL RULE - CHARACTER PRESERVATION:
You MUST preserve ALL people/characters from the reference image:
- Keep EVERY person visible in the original image
- Maintain their exact facial features, expressions, and recognizable characteristics
- Preserve their positions, poses, and spatial relationships
- Keep their clothing and appearance (unless specifically instructed to change in the prompt)
- DO NOT change the number of people in the image
- DO NOT alter their facial identities or features
- Treat all human characters as sacred and unchangeable

Only modify:
- Objects/animals/items as specified in the prompt
- Background/environment as described
- Lighting and atmosphere as needed
- Non-human elements

This is an EDITING operation, not a recreation. Keep all people exactly as they are in the reference image.`;
        } else {
          // Standard mode - can focus on main subject
          createPrompt = `${prompt}

CRITICAL: Keep the person's facial identity from the reference image. Transform them according to the description above while maintaining their recognizable features.`;
        }

        const imageResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash-image-preview',
            messages: [{
              role: 'user',
              content: [
                { type: 'text', text: createPrompt },
                { type: 'image_url', image_url: { url: imageUrl } }
              ]
            }],
            modalities: ['image', 'text']
          })
        });

        if (!imageResponse.ok) {
          console.error(`Failed to generate image ${i + 1}`);
          continue;
        }

        const imageData = await imageResponse.json();
        const generatedImageUrl = imageData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        
        if (generatedImageUrl) {
          images.push(generatedImageUrl);
        }

        // Deduct 1 credit per image
        await supabaseClient.rpc('deduct_credit', { _user_id: user.id, _amount: 1 });
      }

      const { data: newBalance } = await supabaseClient.rpc('get_user_credit_balance', { _user_id: user.id });

      return new Response(
        JSON.stringify({ images, creditsRemaining: newBalance || 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (operation === 'restore') {
      // Build detailed restoration prompt based on options
      const tasks: string[] = [];
      
      if (options?.colorize) {
        tasks.push('Intelligently colorize black and white photos with historically accurate and natural colors. Analyze the era, clothing, and context to choose realistic skin tones, fabric colors, and environmental hues. Make colors look authentic, not oversaturated or artificial');
      }
      if (options?.smooth) {
        tasks.push('Smooth skin tones and reduce noise while preserving important facial features, textures, and details. Use advanced denoising that maintains sharpness');
      }
      if (options?.contrast) {
        tasks.push('Enhance contrast and dynamic range intelligently. Balance highlights and shadows to reveal hidden details while avoiding blown-out areas');
      }
      if (options?.sharpen) {
        tasks.push('Increase sharpness and clarity using smart sharpening. Focus especially on faces, eyes, and important subjects while avoiding over-sharpening artifacts');
      }
      if (options?.fixDefects) {
        tasks.push('Use AI inpainting to automatically detect and seamlessly repair scratches, tears, stains, fading, creases, spots, and other physical damage. Fill missing areas naturally');
      }
      if (options?.fixBackground) {
        tasks.push('Restore and enhance the background. Remove distracting elements, fix damaged background areas, clean up noise and artifacts, and make the background complement the main subject naturally');
      }
      if (options?.enhanceContext) {
        tasks.push('Enhance the environmental context and atmosphere. Improve lighting consistency, adjust depth of field naturally, enhance spatial relationships, and make the overall scene more cohesive and professional');
      }
      
      // Default comprehensive restoration if no options specified
      if (tasks.length === 0) {
        aiPrompt = `Professional photo restoration: Analyze this old or damaged photo and comprehensively restore it. Remove scratches, tears, dust, stains. Fix fading and color degradation. If black and white, add realistic natural colors using historical context. Enhance contrast, sharpness and clarity. Smooth noise while preserving texture. Make faces clear and vibrant. Restore background naturally. Keep original composition but transform quality to professional modern standard.`;
      } else {
        aiPrompt = `Professional photo restoration with specific enhancements: ${tasks.join('. ')}. Maintain the original composition, subjects, and historical accuracy. Apply these improvements to achieve professional quality with natural, authentic results.`;
      }
      
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    } else if (operation === 'apply-style') {
      // Get intensity from either styleIntensity or options.intensity
      const intensityRaw = typeof styleIntensity === 'number' ? styleIntensity : (typeof options?.intensity === 'number' ? options.intensity : 70);
      const intensity = Math.max(30, Math.min(100, intensityRaw));
      
      aiPrompt = `Transform this image with the following style: ${prompt}. 

⚖️ STYLE INTENSITY: ${intensity}%
- At ${intensity}% intensity:
  - Apply ~${intensity}% of the style characteristics described
  - Preserve ~${100 - intensity}% of the original image's appearance
  - 30% = minimal change (light blend, keep most original features)
  - 70% = balanced (harmonious blend of original and style)
  - 100% = full style adoption (strong style application)

Maintain the subject but apply the artistic style creatively according to the intensity level.`;
      
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    } else if (operation === 'enhance') {
      // Build enhance prompt based on custom prompt and options
      let enhancePrompt = '';
      
      if (prompt) {
        // User provided custom instructions
        enhancePrompt = `Professional photo enhancement with custom instructions: ${prompt}. `;
      } else {
        // Default enhancement
        enhancePrompt = 'Professional photo enhancement: Analyze and enhance this image. Improve lighting balance and exposure. Increase sharpness and clarity. Enhance color vibrancy and saturation. Optimize contrast and dynamic range. Reduce noise while preserving details. ';
      }

      // Add advanced options
      if (options?.preserveFace) {
        enhancePrompt += 'CRITICAL: Preserve all original facial features exactly as they are - skin tone, facial structure, eyes, nose, mouth, and overall appearance must remain completely unchanged. Only enhance lighting and quality around the face without altering any facial characteristics. ';
      }

      if (options?.replaceFace && options?.faceImage) {
        enhancePrompt += 'Replace the main subject\'s face with the face from the reference image provided. Match skin tone, lighting, and blend seamlessly while maintaining natural proportions and the original photo\'s style. ';
        content = [
          { type: 'text', text: enhancePrompt },
          { type: 'image_url', image_url: { url: imageUrl } },
          { type: 'image_url', image_url: { url: options.faceImage } }
        ];
      } else if (options?.addPerson) {
        if (options?.personImage) {
          enhancePrompt += 'Add the person from the reference image into this scene. Place them naturally in the composition with proper lighting, shadows, perspective, and depth to make them look like they were originally part of the photo. ';
          content = [
            { type: 'text', text: enhancePrompt },
            { type: 'image_url', image_url: { url: imageUrl } },
            { type: 'image_url', image_url: { url: options.personImage } }
          ];
        } else if (options?.personPrompt) {
          enhancePrompt += `Add a person to this scene based on the following description: ${options.personPrompt}. Integrate them naturally with proper lighting, shadows, perspective, and make them look like they belong in the original photo. `;
          content = [
            { type: 'text', text: enhancePrompt },
            { type: 'image_url', image_url: { url: imageUrl } }
          ];
        }
      }

      // Default content if no special options
      if (!content.length) {
        enhancePrompt += 'Make it look professionally edited with natural, authentic results.';
        content = [
          { type: 'text', text: enhancePrompt },
          { type: 'image_url', image_url: { url: imageUrl } }
        ];
      }
      
      aiPrompt = enhancePrompt;
    } else if (operation === 'mimic-style' || operation === 'copy-style') {
      // Enhanced Style Transfer - CRITICAL: Transform USER's photo using TEMPLATE as style reference
      let stylePrompt = `🎨 CHARACTER TRANSFORMATION SPECIALIST 🎨

⚠️ CRITICAL INSTRUCTIONS - READ CAREFULLY ⚠️

YOU ARE GIVEN TWO IMAGES:
🎭 IMAGE 1 (FIRST): The STYLE TEMPLATE - This shows the TARGET appearance, style, and scene to recreate
📸 IMAGE 2 (SECOND): The USER'S ORIGINAL PHOTO - This person/subject is your BASE to transform

YOUR MISSION: 
Transform the person/subject in IMAGE 2 to adopt the visual style, outfit, pose, and scene from IMAGE 1.

🚫 ABSOLUTELY FORBIDDEN - DO NOT DO THESE:
❌ DO NOT return IMAGE 1 unchanged or with minor edits
❌ DO NOT copy/paste IMAGE 1
❌ DO NOT ignore IMAGE 2
❌ DO NOT create an entirely new person unrelated to IMAGE 2
❌ DO NOT just overlay IMAGE 2 onto IMAGE 1's background

✅ WHAT YOU MUST DO:

1️⃣ ANALYZE IMAGE 1 (Template) FOR STYLE ELEMENTS:
   - Study the outfit, clothing, costume details
   - Observe the pose, body position, gesture
   - Note the hairstyle, hair color, accessories
   - Examine the background, environment, scene
   - Analyze lighting, colors, artistic effects
   - Understand the overall artistic style (fantasy, realistic, anime, etc.)

2️⃣ IDENTIFY IMAGE 2 (User's photo):
   - Find the main person/subject in their original photo
   - Keep their fundamental identity (facial structure, proportions)
   - This is YOUR CANVAS - the person you will transform

3️⃣ TRANSFORMATION PROCESS - APPLY IMAGE 1's STYLE TO IMAGE 2:
   📦 COSTUME/OUTFIT: Replace IMAGE 2's clothing with IMAGE 1's outfit EXACTLY
   💇 HAIR: Transform IMAGE 2's hair to match IMAGE 1's style and color
   🎭 EXPRESSION: Adjust IMAGE 2's facial expression to match IMAGE 1's mood
   🕺 POSE: Modify IMAGE 2's body pose to match IMAGE 1's stance
   🌅 SCENE: Recreate IMAGE 1's background and environment around IMAGE 2's person
   💡 LIGHTING: Apply IMAGE 1's lighting effects to IMAGE 2
   🎨 ARTISTIC STYLE: Render in the same artistic style as IMAGE 1
   🌈 COLORS: Match IMAGE 1's color palette and grading

4️⃣ FINAL RESULT SHOULD SHOW:
   ✓ The person from IMAGE 2, still recognizable
   ✓ Wearing IMAGE 1's outfit/costume
   ✓ In IMAGE 1's pose and scene
   ✓ With IMAGE 1's artistic style and effects
   ✓ A convincing "what if IMAGE 2's person was in IMAGE 1's world" result

🎯 THINK OF IT AS:
"Take the person from the second photo and imagine them dressed up, posed, and placed in the exact scenario shown in the first photo. Make it look like they did a professional photoshoot or are a character in that style."

📋 QUALITY CHECKLIST BEFORE OUTPUT:
□ Did I start with the person from IMAGE 2? (Not IMAGE 1)
□ Does the face/person still somewhat resemble IMAGE 2?
□ Are they wearing IMAGE 1's outfit? (Not their original clothes)
□ Are they in IMAGE 1's pose and scene?
□ Did I apply IMAGE 1's artistic style and effects?
□ Is this a TRANSFORMATION, not a copy of IMAGE 1?

🎪 EXAMPLE SCENARIOS TO HELP YOU UNDERSTAND:
- If IMAGE 1 = warrior with armor in forest, IMAGE 2 = man in casual clothes
  → OUTPUT = that man transformed into a warrior with armor in forest

- If IMAGE 1 = princess in ballgown at castle, IMAGE 2 = woman in office attire
  → OUTPUT = that woman transformed into princess in ballgown at castle

- If IMAGE 1 = astronaut in space, IMAGE 2 = child at home
  → OUTPUT = that child transformed into astronaut in space`;
      
      // Add custom prompt if provided
      if (prompt) {
        stylePrompt += `\n\n📝 ADDITIONAL STYLE CONTEXT:\n${prompt}\nUse this to better understand IMAGE 1 template's style characteristics.`;
      }

      // Add intensity control
      const intensityRaw = typeof options?.intensity === 'number' ? options.intensity : 100;
      const intensity = Math.max(0, Math.min(100, intensityRaw));
      stylePrompt += `\n\n⚖️ INTENSITY LEVEL: ${intensity}%
At ${intensity}% intensity:
- Apply ~${intensity}% of IMAGE 1's style characteristics
- Preserve ~${100 - intensity}% of IMAGE 2's original appearance
- 0% = minimal change, 100% = full style adoption (still keep identity of IMAGE 2 person)`;

      // Handle blend multiple styles
      if (options?.blendStyles && Array.isArray(options.blendStyles) && options.blendStyles.length > 1) {
        const stylesDesc = options.blendStyles.map((s: any) => `${s.name} (${s.weight}%)`).join(', ');
        stylePrompt += `\n\n🎨 MULTIPLE STYLE BLENDING:\nHarmoniously combine characteristics from these styles: ${stylesDesc}.\nWeight each style's influence according to the percentages shown.`;
      }
      
      stylePrompt += `\n\n🎬 FINAL REMINDER: 
Your output MUST be the person from IMAGE 2 (user's photo) transformed to match the style/appearance/scene of IMAGE 1 (template).
It should NOT be IMAGE 1 returned unchanged!
Think: "Style from template (photo 1) + Person from user photo (photo 2) = Transformed result"`;
      
      content = [
        { type: 'text', text: stylePrompt },
        { type: 'image_url', image_url: { url: referenceImage } },  // IMAGE 1: Template
        { type: 'image_url', image_url: { url: imageUrl } }          // IMAGE 2: User's photo
      ];
      
      aiPrompt = stylePrompt;
    } else if (operation === 'trend') {
      // Trend styles from Trends page or creative styles library
      aiPrompt = prompt || 'Apply a trendy style transformation to this image';
      
      // If reference image is provided, it means this is a creative style with a template
      // In this case: imageUrl = user's photo, referenceImage = template/example photo
      if (referenceImage) {
        // Creative style: use user's photo as base and template as reference
        aiPrompt = `${prompt}\n\nIMPORTANT: The FIRST image is the user's photo that should be transformed. The SECOND image is the template/example showing the desired style and composition. Apply the visual style, composition, and artistic elements from the template to the user's photo.`;
        content = [
          { type: 'text', text: aiPrompt },
          { type: 'image_url', image_url: { url: imageUrl } },
          { type: 'image_url', image_url: { url: referenceImage } }
        ];
      } else {
        // Regular trend: just transform the image with the prompt
        content = [
          { type: 'text', text: aiPrompt },
          { type: 'image_url', image_url: { url: imageUrl } }
        ];
      }
    } else if (operation === 'detect-gender') {
      // Gender detection for ID photos
      aiPrompt = 'Analyze this image and determine the gender of the person. Respond with only one word: either "male" or "female".';
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    } else if (operation === 'analyze-style') {
      // Analyze image and generate comprehensive detailed style prompt
      const targetLang = language === 'vi' ? 'Vietnamese' : 'English';
      aiPrompt = `You are an expert art analyst. Analyze this image in extreme detail and create a comprehensive AI style prompt in ${targetLang} (400-600 words) that can accurately recreate this exact style on other images.

DETAILED ANALYSIS REQUIREMENTS:

1. ARTISTIC STYLE & TECHNIQUE (be very specific):
   - Exact artistic medium (oil painting, watercolor, digital art, photography, 3D render, mixed media, etc.)
   - Specific techniques used (brush strokes, blending, textures, filters, effects)
   - Art movement or style influence (impressionism, realism, anime, cartoon, abstract, etc.)
   - Level of detail and finish (rough sketch, highly detailed, minimalist, etc.)

2. COLOR ANALYSIS (precise details):
   - Primary, secondary, and accent colors with their specific shades
   - Color temperature (warm/cool) and overall palette mood
   - Saturation levels (vibrant, muted, desaturated, oversaturated)
   - Color harmony technique (complementary, analogous, monochromatic, triadic)
   - Specific color effects (gradients, color bleeds, chromatic aberration, etc.)

3. LIGHTING & ATMOSPHERE (comprehensive):
   - Light source direction, intensity, and quality (soft/hard, diffused/direct)
   - Shadow characteristics (deep, soft, colored, dramatic)
   - Highlight treatment and glow effects
   - Ambient lighting and overall brightness
   - Time of day feeling and environmental lighting
   - Specific lighting techniques (rim light, backlighting, studio lighting, natural light)

4. TEXTURE & SURFACE QUALITY (detailed):
   - Surface textures (smooth, rough, grainy, glossy, matte)
   - Material qualities (metallic, fabric, skin, wood, plastic, etc.)
   - Grain, noise, or film texture present
   - Digital effects or filters applied
   - Level of sharpness vs softness

5. COMPOSITION & STRUCTURE (specific):
   - Layout and framing approach
   - Perspective and depth technique
   - Focal points and visual hierarchy
   - Use of negative space
   - Symmetry or asymmetry
   - Cropping style and aspect ratio feeling

6. MOOD, EMOTION & ATMOSPHERE (nuanced):
   - Overall emotional tone and feeling
   - Energy level (calm, dynamic, intense, peaceful)
   - Atmospheric effects (fog, haze, clarity, dreamlike)
   - Story or narrative elements
   - Cultural or thematic influences

7. POST-PROCESSING & EFFECTS (precise):
   - Specific filters or effects applied
   - Color grading technique
   - Contrast and exposure adjustments
   - Vintage effects, modern digital treatments
   - Any stylization or artistic enhancements
   - Depth of field or blur effects

8. UNIQUE CHARACTERISTICS (what makes it distinctive):
   - Signature elements that define this style
   - Unusual or creative choices
   - Technical innovations or artistic flourishes

FORMAT: Write as a detailed, flowing prompt that an AI can follow to recreate this exact style. Be extremely specific with colors (not just "blue" but "deep navy blue with cyan highlights"), techniques (not just "painted" but "thick impasto oil painting with visible palette knife strokes"), and all visual elements. Include technical terms and precise descriptions. The goal is someone reading this prompt should be able to recreate this exact visual style without seeing the original image.`;
      content = [
        { type: 'text', text: aiPrompt },
        { type: 'image_url', image_url: { url: imageUrl } }
      ];
    }

    // Early handling for metadata suggestion (text-only operation)
    if (operation === 'suggest-metadata') {
      const targetLang = language === 'vi' ? 'Vietnamese' : 'English';
      const metadataPrompt = `Based on this image style prompt, suggest metadata in ${targetLang}:
\nPrompt: ${prompt}
\nGenerate a JSON response with:
- name: A catchy, creative style name (max 50 chars)
- description: A brief description of the style (max 150 chars)
- category: Choose ONE from: Portrait, Landscape, Abstract, Anime, Realistic, Artistic, Fantasy, Sci-Fi, Cyberpunk, Vintage, Modern, Other
- tags: Array of 3-5 relevant tags
\nReturn ONLY valid JSON, no extra text. Example format:
{
  "name": "Neon Cyberpunk Dreams",
  "description": "A futuristic style with vibrant neon colors and cyberpunk aesthetics",
  "category": "Cyberpunk",
  "tags": ["neon", "futuristic", "urban", "night", "tech"]
}`;

      try {
        const metadataResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [{
              role: 'user',
              content: metadataPrompt
            }]
          })
        });

        if (!metadataResponse.ok) {
          console.error('Metadata suggestion failed:', metadataResponse.status);
          return new Response(
            JSON.stringify({ error: 'Không thể tạo gợi ý. Vui lòng thử lại.' }), 
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        const metadataData = await metadataResponse.json();
        let metadataText = metadataData.choices?.[0]?.message?.content?.trim() || '';
        metadataText = metadataText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        const metadata = JSON.parse(metadataText);

        console.log('Metadata suggested (early path):', metadata);
        return new Response(
          JSON.stringify(metadata), 
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      } catch (metadataError) {
        console.error('Metadata suggestion error (early path):', metadataError);
        return new Response(
          JSON.stringify({ error: 'Không thể tạo gợi ý metadata. Vui lòng thử lại.' }), 
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    }

    // Add timeout for AI request (60 seconds)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    // Select model based on operation type
const isImageGenerationOp = ['restore', 'trend', 'apply-style', 'enhance', 'mimic-style', 'copy-style'].includes(operation);
const aiModel = isImageGenerationOp ? 'google/gemini-2.5-flash-image-preview' : 'google/gemini-2.5-flash';

    // Call AI with proper error handling
    let response;
    try {
      response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: aiModel,
          messages: [{ role: 'user', content }],
          ...(isImageGenerationOp && { modalities: ['image', 'text'] })
        }),
        signal: controller.signal
      });
    } catch (fetchError: any) {
      clearTimeout(timeoutId);
      console.error('AI fetch error:', fetchError);
      
      if (fetchError.name === 'AbortError') {
        console.error('AI request timeout after 60 seconds');
        return new Response(
          JSON.stringify({ 
            error: 'Xử lý ảnh quá lâu (timeout 60s). Vui lòng thử lại với ảnh nhỏ hơn hoặc đơn giản hơn.' 
          }), 
          {
            status: 504,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (fetchError.message?.includes('network') || fetchError.message?.includes('connection')) {
        return new Response(
          JSON.stringify({ 
            error: 'Lỗi kết nối mạng. Vui lòng kiểm tra kết nối internet và thử lại.' 
          }), 
          {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      return new Response(
        JSON.stringify({ 
          error: 'Không thể kết nối đến AI. Vui lòng thử lại sau.' 
        }), 
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    clearTimeout(timeoutId);

    // Handle AI response errors
    if (!response.ok) {
      const status = response.status;
      let errorText = '';
      try {
        errorText = await response.text();
      } catch (e) {
        console.error('Failed to read error response:', e);
      }
      
      console.error('AI gateway error:', status, errorText);
      
      if (status === 429) {
        return new Response(
          JSON.stringify({ 
            error: 'Đã vượt quá giới hạn AI. Vui lòng thử lại sau 1-2 phút.' 
          }), 
          {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (status === 402) {
        return new Response(
          JSON.stringify({ 
            error: 'Hết credit AI. Vui lòng nâng cấp gói Premium hoặc mua thêm credit.' 
          }), 
          {
            status: 402,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (status === 503 || status === 504) {
        return new Response(
          JSON.stringify({ 
            error: 'Dịch vụ AI tạm thời quá tải hoặc bảo trì. Vui lòng thử lại sau vài phút.' 
          }), 
          {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (status === 400) {
        return new Response(
          JSON.stringify({ 
            error: 'Yêu cầu không hợp lệ. Vui lòng thử với ảnh khác hoặc mô tả khác.' 
          }), 
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      // Generic error for other status codes
      return new Response(
        JSON.stringify({ 
          error: `AI xử lý thất bại (mã lỗi: ${status}). Vui lòng thử lại sau.` 
        }), 
        {
          status: status >= 500 ? 503 : status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Parse AI response with error handling
    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      return new Response(
        JSON.stringify({ 
          error: 'Lỗi xử lý phản hồi từ AI. Vui lòng thử lại.' 
        }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    // Handle different response types based on operation
    if (operation === 'detect-gender') {
      // Extract text response for gender detection
      const genderText = data.choices?.[0]?.message?.content?.toLowerCase().trim();
      const gender = genderText?.includes('female') ? 'female' : 'male';
      
      console.log('Gender detected:', gender);
      return new Response(
        JSON.stringify({ 
          gender
        }), 
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (operation === 'analyze-style') {
      // Extract text response for style analysis
      let stylePrompt = data.choices?.[0]?.message?.content?.trim() || '';
      
      // Truncate if too long (safety measure)
      const maxPromptLength = 2000; // Characters
      if (stylePrompt.length > maxPromptLength) {
        console.warn(`Style prompt too long (${stylePrompt.length} chars), truncating to ${maxPromptLength}`);
        stylePrompt = stylePrompt.substring(0, maxPromptLength) + '...';
      }
      
      // Translate prompt if language is not English
      if (language && language !== 'en' && stylePrompt) {
        try {
          const targetLangName = language === 'vi' ? 'Vietnamese' : language;
          const translateResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-2.5-flash',
              messages: [{
                role: 'user',
                content: `Translate the following AI image style prompt to ${targetLangName}. Keep it concise and natural. Only return the translated prompt:\n\n${stylePrompt}`
              }]
            })
          });
          
          if (translateResponse.ok) {
            const translateData = await translateResponse.json();
            const translatedPrompt = translateData.choices?.[0]?.message?.content?.trim();
            if (translatedPrompt) {
              stylePrompt = translatedPrompt;
              console.log('Style prompt translated to', language);
            }
          } else {
            console.warn('Translation failed, using original prompt');
          }
        } catch (translateError) {
          console.error('Translation error:', translateError);
          // Continue with English prompt if translation fails
        }
      }
      
      console.log('Style prompt generated:', stylePrompt.substring(0, 200) + (stylePrompt.length > 200 ? '...' : ''));
      return new Response(
        JSON.stringify({ 
          prompt: stylePrompt
        }), 
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (operation === 'suggest-metadata') {
      // AI suggests name, description, category, tags based on style prompt
      const targetLang = language === 'vi' ? 'Vietnamese' : 'English';
      const metadataPrompt = `Based on this image style prompt, suggest metadata in ${targetLang}:

Prompt: ${prompt}

Generate a JSON response with:
- name: A catchy, creative style name (max 50 chars)
- description: A brief description of the style (max 150 chars)
- category: Choose ONE from: Portrait, Landscape, Abstract, Anime, Realistic, Artistic, Fantasy, Sci-Fi, Cyberpunk, Vintage, Modern, Other
- tags: Array of 3-5 relevant tags

Return ONLY valid JSON, no extra text. Example format:
{
  "name": "Neon Cyberpunk Dreams",
  "description": "A futuristic style with vibrant neon colors and cyberpunk aesthetics",
  "category": "Cyberpunk",
  "tags": ["neon", "futuristic", "urban", "night", "tech"]
}`;

      try {
        const metadataResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [{
              role: 'user',
              content: metadataPrompt
            }]
          })
        });

        if (!metadataResponse.ok) {
          console.error('Metadata suggestion failed:', metadataResponse.status);
          return new Response(
            JSON.stringify({ error: 'Không thể tạo gợi ý. Vui lòng thử lại.' }), 
            {
              status: 500,
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }

        const metadataData = await metadataResponse.json();
        let metadataText = metadataData.choices?.[0]?.message?.content?.trim() || '';
        
        // Clean up JSON response (remove markdown code blocks if present)
        metadataText = metadataText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        
        const metadata = JSON.parse(metadataText);
        
        console.log('Metadata suggested:', metadata);
        return new Response(
          JSON.stringify(metadata), 
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      } catch (metadataError) {
        console.error('Metadata suggestion error:', metadataError);
        return new Response(
          JSON.stringify({ error: 'Không thể tạo gợi ý metadata. Vui lòng thử lại.' }), 
          {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    }
    
    // For image processing operations
    let processedImageUrl = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!processedImageUrl) {
      console.error('No image in AI response:', JSON.stringify(data));
      return new Response(
        JSON.stringify({ 
          error: 'AI không trả về ảnh. Vui lòng thử lại với ảnh khác hoặc mô tả khác.' 
        }), 
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Guard: avoid identical output to inputs for style transfer (string or hash match)
    let identicalToInput = false;
    try {
      const getB64 = (s: string | undefined) => {
        const m = s?.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
        return m ? m[1] : null;
      };
      const toBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const hashHex = async (bytes: Uint8Array) => {
        const h = await crypto.subtle.digest('SHA-256', bytes.buffer as ArrayBuffer);
        return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
      };
      const pB64 = getB64(processedImageUrl);
      const iB64 = getB64(imageUrl);
      const rB64 = getB64(referenceImage);

      const [pHash, iHash, rHash] = await Promise.all([
        pB64 ? hashHex(toBytes(pB64)) : Promise.resolve(null),
        iB64 ? hashHex(toBytes(iB64)) : Promise.resolve(null),
        rB64 ? hashHex(toBytes(rB64)) : Promise.resolve(null),
      ]);

      if (
        (pHash && iHash && pHash === iHash) ||
        (pHash && rHash && pHash === rHash)
      ) {
        identicalToInput = true;
        console.warn('Detected identical output to one of the inputs via SHA-256 hash. Forcing retry.');
      }
    } catch (hashErr) {
      console.error('Hash comparison error:', hashErr);
    }

    if (
      (operation === 'mimic-style' || operation === 'copy-style') &&
      (processedImageUrl === imageUrl || processedImageUrl === referenceImage || identicalToInput)
    ) {
      console.warn('AI returned identical image to input. Retrying with reinforced prompt and boosted intensity.');
      try {
        const boostRaw = typeof options?.intensity === 'number' ? options.intensity : 100;
        const boosted = Math.max(90, Math.min(100, boostRaw));
        const retryPrompt = `FORCED TRANSFORMATION MODE
Result MUST NOT be identical or near-identical to either input image.
Make visible changes to outfit, background, pose, lighting, and color grade.
Keep the identity of the person from USER photo.

Intensity: ${boosted}% (full style adoption if needed).`;

        const retryContent = [
          { type: 'text', text: retryPrompt },
          // Swap order on retry to reduce bias
          { type: 'image_url', image_url: { url: imageUrl } },
          { type: 'image_url', image_url: { url: referenceImage } }
        ];

        const retryResp = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash-image-preview',
            messages: [{ role: 'user', content: retryContent }],
            modalities: ['image', 'text']
          })
        });

        if (retryResp.ok) {
          const retryData = await retryResp.json();
          const retryUrl = retryData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          if (retryUrl && retryUrl !== imageUrl && retryUrl !== referenceImage) {
            processedImageUrl = retryUrl;
          } else {
            console.warn('Retry also produced identical image.');
          }
        } else {
          console.error('Retry request failed:', await retryResp.text());
        }
      } catch (retryErr) {
        console.error('Retry error:', retryErr);
      }
    }

    // Create processed image record
    const { data: imageRecord, error: dbError } = await supabaseClient
      .from('processed_images')
      .insert({
        user_id: user.id,
        original_url: imageUrl,
        processed_url: processedImageUrl,
        operation_type: operation,
        status: 'completed',
        metadata: { prompt, options }
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
    }

    // Deduct 1 credit from user balance
    const { data: deductSuccess } = await supabaseClient.rpc('deduct_credit', {
      _user_id: user.id,
      _amount: 1,
      _reference_id: imageRecord?.id
    });

    if (!deductSuccess) {
      console.error('Failed to deduct credit');
    }

    // Get updated credit balance
    const { data: newBalance } = await supabaseClient.rpc('get_user_credit_balance', {
      _user_id: user.id
    });

    console.log('Image processed successfully, new credit balance:', newBalance);
    return new Response(
      JSON.stringify({ 
        processedImageUrl,
        creditsRemaining: newBalance || 0
      }), 
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    // Catch-all error handler
    console.error('Unexpected error in process-image:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    
    const errorMessage = error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định';
    
    // Check for specific error types
    if (errorMessage.includes('quota') || errorMessage.includes('limit')) {
      return new Response(
        JSON.stringify({ 
          error: 'Đã hết quota. Vui lòng mua thêm credit hoặc nâng cấp Premium.' 
        }), 
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    if (errorMessage.includes('timeout') || errorMessage.includes('time out')) {
      return new Response(
        JSON.stringify({ 
          error: 'Xử lý ảnh mất quá nhiều thời gian. Vui lòng thử lại với ảnh nhỏ hơn.' 
        }), 
        {
          status: 504,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    if (errorMessage.includes('network') || errorMessage.includes('connection')) {
      return new Response(
        JSON.stringify({ 
          error: 'Lỗi kết nối. Vui lòng kiểm tra internet và thử lại.' 
        }), 
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
    
    // Generic error message
    return new Response(
      JSON.stringify({ 
        error: 'Đã xảy ra lỗi khi xử lý ảnh. Vui lòng thử lại sau hoặc liên hệ hỗ trợ nếu lỗi vẫn tiếp diễn.' 
      }), 
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});