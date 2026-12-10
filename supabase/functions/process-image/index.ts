import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { runRetentionIfDue } from '../_shared/retention.ts';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from 'https://esm.sh/zod@3.22.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Helper function to notify admins about AI quota issues
async function notifyAdminAboutQuotaIssue(errorType: string, functionName: string) {
  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    
    const title = errorType === '429' 
      ? '⚠️ AI Rate Limit Exceeded' 
      : '🚨 AI Credits Exhausted';
    
    const message = errorType === '429'
      ? `Hệ thống AI đang bị giới hạn tốc độ tại function: ${functionName}. Vui lòng kiểm tra và chờ vài phút.`
      : `Hết credits AI Lovable tại function: ${functionName}. Vui lòng nạp thêm credits tại Settings → Workspace → Usage.`;
    
    await supabaseAdmin.rpc('notify_admins', {
      _title: title,
      _message: message,
      _type: 'warning'
    });
    
    console.log(`Admin notified about ${errorType} error in ${functionName}`);
  } catch (notifyError) {
    console.error('Failed to notify admin:', notifyError);
  }
}

// Helper function to log feature errors
async function logFeatureError(
  userId: string | null,
  featureName: string,
  errorType: string,
  errorMessage: string,
  prompt?: string,
  metadata?: Record<string, any>
) {
  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );
    
    const suggestions: Record<string, string> = {
      'rate_limit': 'Hệ thống đang quá tải. Vui lòng thử lại sau 1-2 phút.',
      'credits': 'Bạn cần nạp thêm credits để tiếp tục sử dụng.',
      'content_policy': 'Prompt có thể chứa nội dung không phù hợp. Hãy thử mô tả khác.',
      'timeout': 'Yêu cầu quá lâu. Hãy thử với prompt ngắn hơn.',
      'unknown': 'Đã xảy ra lỗi. Vui lòng thử lại hoặc liên hệ hỗ trợ.'
    };
    
    await supabaseAdmin.rpc('log_feature_activity', {
      _user_id: userId,
      _feature_name: featureName,
      _action: 'generate',
      _status: 'error',
      _error_type: errorType,
      _error_message: errorMessage,
      _error_suggestion: suggestions[errorType] || suggestions['unknown'],
      _prompt: prompt?.substring(0, 500),
      _metadata: metadata || {}
    });
    
    console.log(`Error logged for feature ${featureName}: ${errorType}`);
  } catch (logError) {
    console.error('Failed to log feature error:', logError);
  }
}

// Face preservation constants - CRITICAL for ALL face-related operations
const PRESERVE_IDENTITY_INSTRUCTION = `
🔒 CRITICAL IDENTITY PRESERVATION RULES (MANDATORY):

1. FACE STRUCTURE - Keep 100% identical from uploaded photo:
   - Exact bone structure and facial architecture
   - Face shape, width, length proportions
   - Jawline, chin shape and contours
   - Cheekbone placement and prominence
   - Forehead size and shape

2. FACIAL FEATURES - Preserve exactly as shown:
   - Eye shape, size, spacing, and iris color
   - Eyebrow shape, thickness, and arch
   - Nose bridge height, width, tip shape
   - Mouth width, lip fullness and shape
   - Ear size and position
   - All facial proportions and ratios

3. HAIR & HEAD - CRITICAL to preserve from original:
   - Hair color (exact shade and tone)
   - Hair texture (straight, wavy, curly, coily)
   - Hair length and volume
   - Hairline shape and position
   - Hair part and flow direction
   - Natural hair characteristics
   ⚠️ IMPORTANT: Only change hairstyle/hair if explicitly described in the style prompt
   ⚠️ If style doesn't mention hair changes, keep EXACT hair from uploaded photo

4. SKIN & DETAILS - Maintain authenticity:
   - Natural skin tone and texture
   - Facial marks, moles, freckles
   - Wrinkles, expression lines
   - Age characteristics
   - Gender characteristics

5. BODY & PHYSIQUE - Preserve core characteristics:
   - Body type and build from original
   - Height proportions
   - Shoulder width
   - Overall physique
   ⚠️ Only transform clothing, not body structure

6. WHAT YOU CAN TRANSFORM (style elements only):
   ✅ Clothing and outfit (always transform to match style)
   ✅ Background and environment (create new scene as per style)
   ✅ Lighting and atmosphere (apply style's lighting)
   ✅ Pose and body position (adjust to match style description)
   ✅ Accessories and props (add as described in style)
   ❌ NEVER change face features
   ❌ NEVER change hair unless style explicitly describes different hair
   ❌ NEVER change body type or build

⚠️ THIS IS AN IDENTITY-PRESERVING TRANSFORMATION: Take the EXACT person (face + hair + basic features) from the uploaded photo and place them into the new styled scene with appropriate outfit and environment. The person should look like themselves in a new setting, not like a different person.
`;

const PRESERVE_FACE_NOTE_VI = "QUAN TRỌNG: Giữ nguyên 100% khuôn mặt, tóc và các nét cơ bản của người trong ảnh gốc. Chỉ thay đổi trang phục, bối cảnh theo phong cách. Nếu phong cách không đề cập đến tóc, GIỮ NGUYÊN tóc từ ảnh gốc.";
const PRESERVE_FACE_NOTE_EN = "CRITICAL: Preserve 100% face, hair and basic features from original photo. Only transform outfit and background according to style. If style doesn't mention hair changes, KEEP EXACT hair from uploaded photo.";

// Helper function to create hash from prompt parameters
async function createPromptHash(params: any): Promise<string> {
  const hashInput = JSON.stringify({
    operation: params.operation,
    prompt: params.prompt?.substring(0, 200), // Use first 200 chars for uniqueness
    language: params.language,
    options: params.options
  });
  
  const encoder = new TextEncoder();
  const data = encoder.encode(hashInput);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').substring(0, 32);
}

// Helper function to check prompt cache
async function checkPromptCache(supabase: any, hash: string, operation: string) {
  try {
    const { data, error } = await supabase
      .from('prompt_cache')
      .select('*')
      .eq('prompt_hash', hash)
      .eq('operation', operation)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (!error && data) {
      // Update hit count (using service role to bypass RLS)
      await supabase
        .from('prompt_cache')
        .update({ hit_count: data.hit_count + 1 })
        .eq('id', data.id);
      
      console.log(`✅ Cache hit for ${operation}: ${hash}`);
      return data.cached_prompt;
    }
  } catch (error) {
    console.log('Cache check failed:', error);
  }
  return null;
}

// Helper function to save to cache
async function saveToCache(supabase: any, hash: string, operation: string, prompt: string, metadata: any = {}) {
  try {
    // Use upsert to handle duplicates
    await supabase
      .from('prompt_cache')
      .upsert({
        prompt_hash: hash,
        operation,
        cached_prompt: prompt,
        metadata,
        hit_count: 0,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
      }, {
        onConflict: 'prompt_hash,operation'
      });
    
    console.log(`💾 Saved to cache for ${operation}: ${hash}`);
  } catch (error) {
    console.log('Cache save failed:', error);
  }
}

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

    // Define validation schema
    const requestSchema = z.object({
      imageUrl: z.string().max(10000000).optional(), // Support base64 images (can be very long)
      operation: z.enum([
        'remix', 'remove', 'add', 'replace', 'enhance', 'restore',
        'mimic-style', 'copy-style', 'suggest-metadata',
        'generate-studio-suggestion', 'generate-studio-prompt',
        'create-studio-images', 'apply-style', 'trend', 'detect-gender', 'analyze-style'
      ]),
      prompt: z.string().max(5000).optional(), // Support longer AI-generated prompts
      referenceImage: z.string().max(10000000).optional(), // Support base64 images
      promptNotes: z.string().max(2000).optional(), // Support detailed notes
      language: z.string().max(10).optional(),
      styleIntensity: z.number().min(0).max(100).optional(),
      additionalInstructions: z.string().max(1000).optional(),
      options: z.object({
        intensity: z.number().min(0).max(100).optional(),
        colorize: z.boolean().optional(),
        removeScratches: z.boolean().optional(),
        enhanceDetails: z.boolean().optional(),
        smoothSkin: z.boolean().optional(),
        fixFading: z.boolean().optional(),
        repairTears: z.boolean().optional(),
        styleIntensity: z.number().min(0).max(100).optional(),
        preserveOriginal: z.boolean().optional(),
        transformMode: z.number().min(1).max(3).optional(),
        blendStyles: z.array(z.string()).optional(),
        smooth: z.boolean().optional(),
        contrast: z.boolean().optional(),
        sharpen: z.boolean().optional(),
        fixDefects: z.boolean().optional(),
        fixBackground: z.boolean().optional(),
        enhanceContext: z.boolean().optional(),
        preserveFace: z.boolean().optional(),
        replaceFace: z.boolean().optional(),
        faceImage: z.string().max(10000000).optional(), // Support base64
        addPerson: z.boolean().optional(),
        personImage: z.string().max(10000000).optional(), // Support base64
        personPrompt: z.string().max(500).optional(),
        ignoreReference: z.boolean().optional(), // Allow explicit control over reference image usage
      }).optional()
    });

    // Validate request
    let validated;
    try {
      validated = requestSchema.parse(requestBody);
    } catch (error) {
      console.error('Validation error:', error);
      return new Response(
        JSON.stringify({ error: 'Dữ liệu đầu vào không hợp lệ. Vui lòng kiểm tra lại.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const { imageUrl, operation, prompt, options, referenceImage, language, styleIntensity, additionalInstructions, promptNotes } = validated;
    
    // Determine whether to use reference image (used throughout the function)
    // - Use reference if provided (Creative Styles, custom styles)
    // - Ignore if explicitly set or no reference available
    const ignoreReference = !referenceImage || options?.ignoreReference === true;
    
    console.log('Processing image:', { 
      operation, 
      hasPrompt: !!prompt, 
      options, 
      hasReference: !!referenceImage,
      ignoreReference,
      intensity: options?.intensity || styleIntensity, 
      transformMode: options?.transformMode || 2,
      blendStyles: options?.blendStyles,
      language: language || 'en',
      hasPromptNotes: !!promptNotes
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

    // Additional validation for style copy operations (allow prompt-only mode when explicitly set)
    const shouldIgnoreReference = options?.ignoreReference === true;
    if ((operation === 'mimic-style' || operation === 'copy-style') && !referenceImage && !shouldIgnoreReference) {
      console.error('Missing reference image for style copy operation');
      return new Response(
        JSON.stringify({ error: 'Thiếu ảnh tham chiếu cho thao tác sao chép phong cách. Vui lòng tải ảnh tham chiếu.' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
      console.log('⚙️ Style copy validation:', { ignoreReference, hasReference: !!referenceImage });
      console.log('👤 Face preservation rule applied', {
        operation,
        ignoreReference,
        hasReference: !!referenceImage,
        noteVi: PRESERVE_FACE_NOTE_VI
      });

    // Check API keys
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    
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

    // Tự xoá ảnh cũ hơn 30 ngày (tối đa 1 lần/ngày, chạy nền)
    {
      const job = runRetentionIfDue(supabaseClient);
      // deno-lint-ignore no-explicit-any
      const rt = (globalThis as any).EdgeRuntime;
      if (rt?.waitUntil) rt.waitUntil(job);
    }

    // Check credit balance - direct query instead of RPC (RPC relies on auth.uid() context)
    const { data: creditData, error: creditError } = await supabaseClient
      .from('user_credits')
      .select('total_credits, used_credits')
      .eq('user_id', user.id)
      .single();

    const creditBalance = creditData
      ? (creditData.total_credits - creditData.used_credits)
      : 0;

    console.log('Credit check for user', user.id, ':', creditBalance, 'credits available');

    if (creditError) {
      console.error('Credit check failed:', creditError);
    }

    if (creditBalance < 1) {
      return new Response(
        JSON.stringify({
          error: 'Bạn đã hết credits. Vui lòng nạp thêm để tiếp tục sử dụng.',
          code: 'INSUFFICIENT_CREDITS',
          credits_required: 1,
          current_balance: creditBalance,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 402 }
      );
    }

    // Prepare image URLs: upload data URLs to storage and use signed URLs to avoid AI extraction errors
    const dataUrlToBytes = (dataUrl: string) => {
      const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
      if (!match) throw new Error('Invalid data URL');
      const mime = match[1];
      const binary = atob(match[2]);
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
      return { bytes, mime };
    };

    const ensureHttpImageUrl = async (url?: string | null) => {
      if (!url) {
        console.log('ensureHttpImageUrl: No URL provided');
        return url as undefined;
      }
      
      if (url.startsWith('data:image')) {
        try {
          console.log('ensureHttpImageUrl: Converting data URL to storage...');
          const { bytes, mime } = dataUrlToBytes(url);
          const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
          const filePath = `ai-inputs/${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
          const { error: upErr } = await supabaseClient.storage
            .from('style-images')
            .upload(filePath, bytes, { contentType: mime, upsert: true });
          if (upErr) {
            console.error('Failed to upload data URL to storage:', upErr);
            throw upErr;
          }
          // Prefer signed URL to work with private buckets
          const { data: signed, error: signErr } = await supabaseClient.storage
            .from('style-images')
            .createSignedUrl(filePath, 3600);
          if (signErr || !signed?.signedUrl) {
            console.error('Failed to create signed URL:', signErr);
            throw signErr || new Error('No signed URL returned');
          }
          console.log('ensureHttpImageUrl: Successfully converted to signed URL');
          return signed.signedUrl;
        } catch (err) {
          console.error('ensureHttpImageUrl: Error processing data URL:', err);
          throw err;
        }
      }
      
      // For HTTP URLs, ensure they're accessible signed URLs if from private storage
      if (url.includes('style-images') && !url.includes('token=')) {
        try {
          console.log('ensureHttpImageUrl: Creating signed URL for storage path...');
          const pathMatch = url.match(/style-images\/(.+)$/);
          if (pathMatch) {
            const filePath = pathMatch[1];
            const { data: signed, error: signErr } = await supabaseClient.storage
              .from('style-images')
              .createSignedUrl(filePath, 3600);
            if (signErr || !signed?.signedUrl) {
              console.error('Failed to create signed URL:', signErr);
              // Fall back to original URL
              return url;
            }
            console.log('ensureHttpImageUrl: Successfully created signed URL');
            return signed.signedUrl;
          }
        } catch (err) {
          console.error('ensureHttpImageUrl: Error creating signed URL:', err);
          // Fall back to original URL
          return url;
        }
      }
      
      console.log('ensureHttpImageUrl: Using URL as-is');
      return url;
    };

    const preparedImageUrl = await ensureHttpImageUrl(imageUrl);
    const preparedReferenceUrl = await ensureHttpImageUrl(referenceImage);

    // Validate that we have a valid image URL for operations that require it
    const textOnlyOps = ['suggest-metadata', 'generate-studio-suggestion', 'generate-studio-prompt'];
    if (!preparedImageUrl && !textOnlyOps.includes(operation)) {
      console.error('Missing image URL after preparation:', { imageUrl, preparedImageUrl });
      return new Response(
        JSON.stringify({ error: 'Không thể xử lý ảnh. Vui lòng thử tải ảnh lên lại.' }), 
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Generate or edit image based on operation
    let aiPrompt = '';
    let content: any[] = [];

    if (operation === 'generate-studio-suggestion') {
      // Quick AI suggestion from basic prompt
      const targetLang = language === 'vi' ? 'Vietnamese' : 'English';
      const { gender, framing, backgroundFocus, hairstyle, body, quickPrompt, theme, context, location, action, outfit, emotion, style, additionalObjects } = requestBody.metadata || {};
      
      // Create cache hash from parameters
      const cacheHash = await createPromptHash({
        operation: 'generate-studio-suggestion',
        prompt: quickPrompt,
        language: targetLang,
        options: { gender, framing, theme, context, style }
      });

      // Check cache first
      const cachedPrompt = await checkPromptCache(supabaseClient, cacheHash, operation);
      if (cachedPrompt) {
        // Return cached result without deducting credit
        const { data: currentBalance } = await supabaseClient.rpc('get_user_credit_balance', { _user_id: user.id });
        return new Response(
          JSON.stringify({ 
            prompt: cachedPrompt, 
            creditsRemaining: currentBalance || 0,
            fromCache: true 
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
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

      // Save to cache for future use
      await saveToCache(supabaseClient, cacheHash, operation, prompt, { 
        language: targetLang,
        metadata: { gender, framing, theme, context, style }
      });

      // Deduct 1 credit
      await supabaseClient.rpc('deduct_credit', { _user_id: user.id, _amount: 1 });
      const { data: newBalance } = await supabaseClient.rpc('get_user_credit_balance', { _user_id: user.id });

      return new Response(
        JSON.stringify({ prompt, creditsRemaining: newBalance || 0, fromCache: false }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (operation === 'generate-studio-prompt') {
      // AI analyzes face image + metadata to create detailed prompt
      const targetLang = language === 'vi' ? 'Vietnamese' : 'English';
      const { gender, framing, backgroundFocus, hairstyle, body, quickPrompt, theme, context, location, action, outfit, emotion, removeObjects, additionalObjects, replaceInstructions, preserveFace, editMode } = requestBody.metadata || {};
      
      // Build prompt based on editMode
      if (editMode === 'remove') {
        // Mode: Remove objects only, keep everything else
        aiPrompt = `You are an expert AI image editing prompt generator. Analyze this image and create a detailed prompt in ${targetLang} (200-400 words) for REMOVING SPECIFIC OBJECTS while preserving everything else.

🔒 CRITICAL PRESERVATION RULES:
- PRESERVE ALL PEOPLE in the image exactly as they are (facial features, expressions, poses, positions, clothing)
- PRESERVE the basic background/scene/context
- ONLY REMOVE: ${removeObjects || 'specified objects'}

User Request:
${quickPrompt ? `- Additional instructions: ${quickPrompt}` : ''}

🗑️ OBJECTS TO REMOVE:
${removeObjects}

Generate a detailed editing prompt that:
1. Explicitly preserves all people unchanged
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

User Request:
${quickPrompt ? `- Additional instructions: ${quickPrompt}` : ''}

➕ OBJECTS TO ADD:
${additionalObjects}

Generate a detailed editing prompt that:
1. Explicitly preserves all people unchanged
2. Adds the specified objects naturally to the scene
3. Positions new objects with proper scale, lighting, perspective, and depth
4. Integrates additions seamlessly so they look like part of the original photo
5. Maintains the original scene atmosphere and photographic realism

Write in ${targetLang}.`;
      } else if (editMode === 'replace') {
        // Mode: Replace specific objects/people based on user instructions
        aiPrompt = `You are an expert AI image editing prompt generator. Analyze this image and create a detailed prompt in ${targetLang} (200-400 words) for REPLACING SPECIFIC OBJECTS/PEOPLE while preserving the scene.

🔒 CRITICAL PRESERVATION RULES:
- PRESERVE the basic background/scene/context
- Follow the replacement instructions precisely

User Request:
${quickPrompt ? `- Additional instructions: ${quickPrompt}` : ''}

🔄 REPLACEMENT INSTRUCTIONS:
${replaceInstructions}

Generate a detailed editing prompt that:
1. Follows the replacement instructions precisely (e.g., "replace person 1 with Iron Man, replace person 2 with Captain America")
2. Preserves any people/objects not mentioned in the instructions
3. Maintains photographic realism and natural integration
4. Matches lighting, perspective, and style of the original image
5. Keeps the background/scene context intact

IMPORTANT: Parse the instructions to identify multiple replacements if specified (e.g., "replace X → Y, replace A → B")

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
        { type: 'image_url', image_url: { url: preparedImageUrl } }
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
      const editMode = requestBody.metadata?.editMode;
      const replaceInstructions = requestBody.metadata?.replaceInstructions || '';
      const images: string[] = [];

      for (let i = 0; i < count; i++) {
        let createPrompt;
        
        if (editMode === 'remove' || editMode === 'add') {
          // For remove/add modes: Strict preservation of all people
          const modeDesc = editMode === 'remove' ? 'OBJECT REMOVAL' : 'OBJECT ADDITION';
          createPrompt = `${prompt}

🔒 ABSOLUTE CRITICAL RULE - ${modeDesc} ONLY:
This is a ${modeDesc} operation. You MUST:
- PRESERVE ALL people exactly as they are (facial features, expressions, poses, positions, clothing)
- PRESERVE the basic background/scene/context
- ${editMode === 'remove' ? 'ONLY REMOVE the specified objects, naturally filling spaces' : 'ONLY ADD the specified objects, positioning them naturally'}
- DO NOT alter, modify, or recreate any people in the image
- Maintain photographic realism and natural integration

This is an EDITING operation, not a recreation. Keep all people unchanged.`;
        } else if (editMode === 'replace') {
          createPrompt = `${prompt}

🔒 REPLACEMENT INSTRUCTIONS:
${replaceInstructions}

This is a SELECTIVE REPLACEMENT operation. Preserve any people/objects not mentioned in the instructions.`;
        } else if (editMode === 'enhance') {
          // Enhance mode: Only improve image quality, no content changes
          createPrompt = `IMAGE QUALITY ENHANCEMENT ONLY:
This is an image quality enhancement operation. You MUST:
- PRESERVE ALL content, people, objects, and background EXACTLY as they are
- DO NOT change facial features, expressions, poses, clothing, or any objects
- DO NOT add or remove anything from the image
- ONLY enhance: sharpness, clarity, color optimization, noise reduction, contrast
- Improve overall image quality while keeping all content identical

CRITICAL: This is pure quality enhancement - no creative changes, no content modifications. Output the same image but with enhanced quality.`;
        } else {
          // Standard mode - remix/creative generation
          createPrompt = `${prompt}

CRITICAL: Keep the person's facial identity from the reference image. Transform them according to the description above while maintaining their recognizable features.

🔒 FACE PRESERVATION:
- ${PRESERVE_FACE_NOTE_VI}
- ${PRESERVE_FACE_NOTE_EN}`;
        }

        const imageResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash-image',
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
          const status = imageResponse.status;
          let errorText = '';
          
          try {
            errorText = await imageResponse.text();
            console.error(`Failed to generate image ${i + 1}, status: ${status}, error:`, errorText);
          } catch (e) {
            console.error(`Failed to generate image ${i + 1}, status: ${status}`);
          }
          
          // Handle critical errors that should stop generation
          if (status === 402) {
            return new Response(
              JSON.stringify({ 
                error: 'payment_required',
                message: 'Dự án đã hết Lovable AI credits. Vui lòng vào Settings → Workspace → Usage để nạp thêm credits hoặc nâng cấp plan.' 
              }), 
              { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
          
          // Try OpenAI fallback for regional restrictions (400 errors)
          if (status === 400 && OPENAI_API_KEY && errorText.toLowerCase().includes('not available')) {
            console.log(`🔄 Trying OpenAI fallback for image ${i + 1}...`);
            
            try {
              const openaiResponse = await fetch('https://api.openai.com/v1/images/generations', {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${OPENAI_API_KEY}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  model: 'gpt-image-1',
                  prompt: createPrompt,
                  n: 1,
                  size: '1024x1024',
                  response_format: 'b64_json'
                }),
              });

              if (!openaiResponse.ok) {
                const openaiError = await openaiResponse.text();
                console.error('OpenAI fallback error:', openaiResponse.status, openaiError);
                throw new Error(`OpenAI failed: ${openaiResponse.status}`);
              }

              const openaiData = await openaiResponse.json();
              const base64Image = openaiData.data?.[0]?.b64_json;
              
              if (base64Image) {
                console.log(`✅ OpenAI fallback successful for image ${i + 1}`);
                images.push(`data:image/png;base64,${base64Image}`);
                
                // Deduct 1 credit per image
                await supabaseClient.rpc('deduct_credit', { _user_id: user.id, _amount: 1 });
                continue;
              }
            } catch (openaiError) {
              console.error('OpenAI fallback failed:', openaiError);
              // Fall through to regular error handling
            }
          }
          
          // For other errors, continue to next image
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
        JSON.stringify({ images, creditsRemaining: newBalance || 0, modelUsed: 'google/gemini-2.5-flash-image' }),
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
        aiPrompt = `CRITICAL: Preserve 100% of the original composition, layout, poses, subject positions, and scene structure. DO NOT create new content or generate new faces. ONLY restore, enhance and repair what exists in the original photo.

Professional photo restoration: Analyze this old or damaged photo and comprehensively restore it. Remove scratches, tears, dust, stains. Fix fading and color degradation. If black and white, add realistic natural colors using historical context. Enhance contrast, sharpness and clarity. Smooth noise while preserving texture. Make faces clear and vibrant. Restore background naturally. Keep original composition but transform quality to professional modern standard.`;
      } else {
        aiPrompt = `CRITICAL: Preserve 100% of the original composition, layout, poses, and scene structure. DO NOT create new content or generate new subjects. ONLY restore and enhance what exists.

Professional photo restoration with specific enhancements: ${tasks.join('. ')}. Maintain the original composition, subjects, and historical accuracy. Apply these improvements to achieve professional quality with natural, authentic results.`;
      }
      
      // Add user's prompt notes if provided
      if (promptNotes && promptNotes.trim()) {
        aiPrompt += `\n\n⚠️ REFERENCE INFORMATION ONLY (for unclear/blurry areas): ${promptNotes.trim()}. Use this information ONLY to guide accurate restoration when the original photo details are too damaged or unclear to identify. DO NOT use this to create new content - only to restore the EXISTING content more accurately.`;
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

Maintain the subject but apply the artistic style creatively according to the intensity level.

${PRESERVE_IDENTITY_INSTRUCTION}

📋 ADDITIONAL NOTES:
- ${PRESERVE_FACE_NOTE_VI}
- ${PRESERVE_FACE_NOTE_EN}`;
      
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
        enhancePrompt += `CRITICAL: Preserve all original facial features exactly as they are.

${PRESERVE_IDENTITY_INSTRUCTION}

📋 ADDITIONAL NOTES:
- ${PRESERVE_FACE_NOTE_VI}
- ${PRESERVE_FACE_NOTE_EN}

Only enhance lighting and quality around the face without altering any facial characteristics.
`;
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
      // Optimized Style Transfer with CRITICAL rules
      const transformMode = options?.transformMode || 2;
      const intensityRaw = typeof options?.intensity === 'number' ? options.intensity : 100;
      const intensity = Math.max(0, Math.min(100, intensityRaw));

      // Validation for Creative Styles
      if (operation === 'mimic-style' && referenceImage && ignoreReference) {
        console.warn('⚠️ Creative Style detected but ignoreReference is true. This may not produce expected results.');
      }
      
      console.log('⚙️ Style copy validation:', { ignoreReference, hasReference: !!referenceImage });
      console.log('🧭 Style mode:', { transformMode, intensity, ignoreReference, hasReference: !!referenceImage, operation });

      let stylePrompt: string;

      // CREATIVE STYLE MODE: Always use text-based style application
      // Template image is for USER viewing only, NOT sent to AI
      console.log('🎯 CREATIVE STYLE MODE: Applying style description to user image (template image NOT sent to AI)');
      
      let userPrompt = (prompt || '').trim();
      
      // Clean up any reference image mentions from the style prompt
      if (userPrompt.includes('IMAGE 2') || userPrompt.includes('IMAGE 1') || 
          userPrompt.includes('ảnh đối tượng theo mẫu') || userPrompt.includes('ảnh mẫu') ||
          userPrompt.includes('template') || userPrompt.includes('reference image')) {
        console.log('⚠️ Cleaning reference image mentions from style prompt');
        userPrompt = userPrompt
          .replace(/IMAGE\s*2[^.!?\n]*/gi, '')
          .replace(/IMAGE\s*1[^.!?\n]*/gi, '')
          .replace(/ảnh đối tượng theo mẫu[^.!?\n]*/gi, '')
          .replace(/ảnh mẫu[^.!?\n]*/gi, '')
          .replace(/template[^.!?\n]*/gi, '')
          .replace(/reference image[^.!?\n]*/gi, '')
          .replace(/⚠️ GHI CHÚ QUAN TRỌNG:[^\n]*/gi, '')
          .trim();
      }

      // Build style transformation prompt using only text description
      stylePrompt = `CREATIVE STYLE TRANSFORMATION - IDENTITY PRESERVATION MODE

${PRESERVE_IDENTITY_INSTRUCTION}

🎨 STYLE TO APPLY:
${userPrompt || '(No specific style description provided)'}

🎯 TRANSFORMATION MODE ${transformMode}:
${transformMode === 1 
  ? '- Keep original background composition\n- Apply style to person, lighting, and atmosphere\n- Face remains 100% identical to uploaded photo'
  : '- Create new background and scene as described in style\n- Transform person to match the described style\n- Face remains 100% identical to uploaded photo'
}

⚖️ TRANSFORMATION INTENSITY: ${intensity}%
- Apply style changes at ${intensity}% strength to outfit, hair, background
- Face preservation remains at 100% regardless of intensity

🔄 STEP-BY-STEP PROCESS:
1. ANALYZE the uploaded photo's face in detail (all features, proportions, characteristics)
2. EXTRACT the face identity completely
3. CREATE the styled scene (outfit, hair, background, lighting as per style description)
4. SEAMLESSLY INTEGRATE the extracted face into the styled scene
5. BLEND naturally so face looks like it belongs, but features remain unchanged

✅ TRANSFORMATION CHECKLIST:
☑ New outfit/clothing matching style description
☑ New hairstyle matching style description
☑ New background/environment matching style
☑ New lighting and atmosphere matching style
☑ New pose if described in style
☑ Face features 100% identical to uploaded photo
☑ Natural integration without visible seams

❌ FORBIDDEN CHANGES:
✖ Any alteration to facial bone structure
✖ Any change to eye shape, size, or color
✖ Any modification to nose shape or size
✖ Any adjustment to mouth shape or lips
✖ Any change to face proportions or ratios
✖ Creating a different person's face
✖ Returning the original photo unchanged

🎯 EXPECTED RESULT:
A completely transformed image with the style applied (new outfit, hair, background, lighting) where the person's face is absolutely identical to the uploaded photo - as if we performed a professional face swap, taking their exact face and placing it perfectly into the new styled scene.

Transform this photo NOW using FACE SWAP technique while applying the style description.`;

      console.log('✅ STYLE-FROM-TEXT MODE', {
        promptLength: stylePrompt.length,
        intensity,
        transformMode,
        hasUserPrompt: !!userPrompt && userPrompt.length > 0,
        facePreservationApplied: true
      });

      content = [
        { type: 'text', text: stylePrompt },
        { type: 'image_url', image_url: { url: preparedImageUrl } } // Only user's uploaded image
      ];

      aiPrompt = stylePrompt;
    } else if (operation === 'trend') {
      // Trend styles from Trends page or creative styles library
      aiPrompt = prompt || 'Apply a trendy style transformation to this image';
      
      // If reference image is provided, it means this is a creative style with a template
      // In this case: imageUrl = user's photo, referenceImage = template/example photo
      if (referenceImage) {
        // Creative style: use user's photo as base and template as reference
        // Reference image removed for OpenAI testing - using prompt only
        aiPrompt = `${prompt}

IMPORTANT: Apply the style description above to transform this photo. Use the detailed style instructions in the prompt to recreate the desired visual aesthetic.

${PRESERVE_IDENTITY_INSTRUCTION}

📋 ADDITIONAL NOTES:
- ${PRESERVE_FACE_NOTE_VI}
- ${PRESERVE_FACE_NOTE_EN}`;
        content = [
          { type: 'text', text: aiPrompt },
          { type: 'image_url', image_url: { url: preparedImageUrl } }
          // Reference image removed for OpenAI testing
        ];
      } else {
        // Regular trend: just transform the image with the prompt
        aiPrompt = `${aiPrompt}

${PRESERVE_IDENTITY_INSTRUCTION}

📋 ADDITIONAL NOTES:
- ${PRESERVE_FACE_NOTE_VI}
- ${PRESERVE_FACE_NOTE_EN}`;
        content = [
          { type: 'text', text: aiPrompt },
          { type: 'image_url', image_url: { url: preparedImageUrl } }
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

    // Select model based on operation type
const isImageGenerationOp = ['restore', 'trend', 'apply-style', 'enhance', 'mimic-style', 'copy-style'].includes(operation);
const aiModel = isImageGenerationOp ? 'google/gemini-2.5-flash-image-preview' : 'google/gemini-2.5-flash';

    // Check if we need to generate 2 images (Mode 3)
    const transformMode = options?.transformMode || 2;
    const generateDualImages = (operation === 'mimic-style' || operation === 'copy-style') && transformMode === 3 && !ignoreReference;

    // Function to call AI with retry logic
    const callAIForImage = async (promptContent: any, retries = 3) => {
      let lastError;
      
      for (let attempt = 0; attempt < retries; attempt++) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 90000); // Increased to 90s

        try {
          console.log(`🔄 AI request attempt ${attempt + 1}/${retries}`, {
            timestamp: new Date().toISOString(),
            model: aiModel,
            operation,
          });
          
          // Log the content being sent (text parts only, not full images)
          if (Array.isArray(promptContent)) {
            console.log('🔍 Content structure:', promptContent.map((item: any) => ({
              type: item.type,
              textLength: item.type === 'text' ? item.text?.length : undefined,
              textPreview: item.type === 'text' ? item.text?.substring(0, 150) : undefined,
              hasImageUrl: item.type === 'image_url' ? !!item.image_url?.url : undefined,
              imageUrlType: item.type === 'image_url' && item.image_url?.url 
                ? (item.image_url.url.startsWith('data:') ? 'data-url' : 
                   item.image_url.url.startsWith('http') ? 'http-url' : 'unknown')
                : undefined,
              imageUrlLength: item.type === 'image_url' ? item.image_url?.url?.length : undefined
            })));
          } else if (typeof promptContent === 'string') {
            console.log('🔍 Text prompt length:', promptContent.length, 'preview:', promptContent.substring(0, 150));
          }
          
          console.log('📡 Sending request to AI gateway...');
          const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: aiModel,
              messages: [{ role: 'user', content: promptContent }],
              ...(isImageGenerationOp && { modalities: ['image', 'text'] })
            }),
            signal: controller.signal
          });

          clearTimeout(timeoutId);
          console.log('📥 Received response from AI gateway:', {
            status: response.status,
            statusText: response.statusText,
            ok: response.ok,
          });
          
          // If response is 429 (rate limit), retry with exponential backoff
          if (response.status === 429) {
            lastError = new Error(`Rate limit exceeded (429)`);
            console.error(`⚠️ Rate limit hit, attempt ${attempt + 1}/${retries}`);
            
            if (attempt < retries - 1) {
              // Exponential backoff for rate limits: 5s, 10s, 20s
              const delay = Math.pow(2, attempt + 2) * 2500;
              console.log(`⏳ Waiting ${delay}ms before retry due to rate limit...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }
          }
          
          // If response is 503/504, retry with backoff
          if (response.status === 503 || response.status === 504) {
            lastError = new Error(`AI gateway returned ${response.status}`);
            console.error(`⚠️ AI gateway overloaded (${response.status}), attempt ${attempt + 1}/${retries}`);
            
            if (attempt < retries - 1) {
              // Exponential backoff: 2s, 4s, 8s
              const delay = Math.pow(2, attempt + 1) * 1000;
              console.log(`⏳ Waiting ${delay}ms before retry...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }
          }
          
          // If response is 500, log error details and retry
          if (response.status === 500) {
            try {
              const errorText = await response.text();
              lastError = new Error(`AI gateway internal error (500): ${errorText}`);
              console.error(`❌ AI gateway 500 error:`, {
                attempt: attempt + 1,
                errorPreview: errorText.substring(0, 200),
              });
            } catch (e) {
              lastError = new Error(`AI gateway internal error (500)`);
              console.error(`❌ AI gateway 500 error (could not read response)`);
            }
            
            if (attempt < retries - 1) {
              const delay = Math.pow(2, attempt + 1) * 1000;
              console.log(`⏳ Waiting ${delay}ms before retry...`);
              await new Promise(resolve => setTimeout(resolve, delay));
              continue;
            }
          }
          
          // Success or other error
          console.log(`✅ AI request successful on attempt ${attempt + 1}`);
          return response;
          
        } catch (fetchError: any) {
          clearTimeout(timeoutId);
          lastError = fetchError;
          
          console.error(`❌ Fetch error on attempt ${attempt + 1}:`, {
            name: fetchError.name,
            message: fetchError.message,
          });
          
          // Don't retry on timeout or abort errors
          if (fetchError.name === 'AbortError') {
            console.error('🚨 Request aborted (timeout)');
            throw fetchError;
          }
          
          // Retry on network errors
          if (attempt < retries - 1) {
            const delay = Math.pow(2, attempt + 1) * 1000;
            console.log(`⏳ Network error, retrying in ${delay}ms...`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
          
          console.error(`🚨 All ${retries} attempts failed`);
        }
      }
      
      // All retries failed
      console.error('🚨 AI call failed after all retries:', {
        lastError: lastError?.message || 'Unknown error',
      });
      throw lastError;
    };

    // Call AI with proper error handling
    let response;
    let response2; // For Mode 3 second image
    
    console.log('🤖 Calling AI gateway...', {
      model: aiModel,
      operation,
      contentLength: Array.isArray(content) ? content.length : 0,
      hasText: Array.isArray(content) ? content.some((c: any) => c.type === 'text') : false,
      hasImage: Array.isArray(content) ? content.some((c: any) => c.type === 'image_url') : false,
    });
    
    try {
      response = await callAIForImage(content);
      console.log('✅ AI gateway responded', { status: response.status });
    } catch (fetchError: any) {
      console.error('❌ AI fetch error:', {
        name: fetchError.name,
        message: fetchError.message,
        stack: fetchError.stack?.substring(0, 500),
      });
      
      if (fetchError.name === 'AbortError') {
        console.error('AI request timeout after 90 seconds');
        return new Response(
          JSON.stringify({ 
            error: 'Xử lý ảnh quá lâu (timeout 90s). Ảnh có thể quá phức tạp. Vui lòng thử lại với ảnh đơn giản hơn hoặc giảm style intensity.' 
          }), 
          {
            status: 504,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (fetchError.message?.includes('network') || fetchError.message?.includes('connection')) {
        console.error('Network error detected');
        return new Response(
          JSON.stringify({ 
            error: 'Lỗi kết nối mạng. Vui lòng kiểm tra kết nối internet và thử lại.',
            details: fetchError.message
          }), 
          {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      console.error('Unknown AI error, returning generic message');
      return new Response(
        JSON.stringify({ 
          error: 'Không thể kết nối đến AI. Vui lòng thử lại sau.',
          details: fetchError.message || String(fetchError)
        }), 
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Declare processedImageUrl early for fallback logic in error handling
    let processedImageUrl: string | null = null;

    // Handle AI response errors
    if (!response.ok) {
      const status = response.status;
      let errorText = '';
      let errorDetail = '';
      let parsedError: any = null;
      
      try {
        errorText = await response.text();
        
        // Try to parse error JSON to extract specific error messages
        try {
          parsedError = JSON.parse(errorText);
          
          // Extract OpenAI/provider-specific error messages
          if (parsedError?.error?.metadata?.raw) {
            const rawError = JSON.parse(parsedError.error.metadata.raw);
            errorDetail = rawError?.error?.message || '';
          } else if (parsedError?.error?.message) {
            errorDetail = parsedError.error.message;
          }
        } catch (parseErr) {
          console.log('Could not parse error JSON, using raw text');
        }
      } catch (e) {
        console.error('Failed to read error response:', e);
      }
      
      console.error('AI gateway error:', status, errorText);
      if (errorDetail) {
        console.error('Error detail:', errorDetail);
      }
      
      if (status === 429) {
        await notifyAdminAboutQuotaIssue('429', 'process-image');
        return new Response(
          JSON.stringify({ 
            error: 'Hệ thống AI đang quá tải. Admin đã được thông báo. Vui lòng đợi 2-3 phút và thử lại.',
            code: 'AI_RATE_LIMIT'
          }), 
          {
            status: 429,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (status === 402) {
        await notifyAdminAboutQuotaIssue('402', 'process-image');
        return new Response(
          JSON.stringify({ 
            error: 'Hệ thống đã hết quota AI. Admin đã được thông báo để xử lý.',
            code: 'AI_QUOTA_EXHAUSTED'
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
            error: 'Dịch vụ AI đang quá tải. Hệ thống đã thử lại 3 lần nhưng vẫn thất bại. Vui lòng đợi 1-2 phút và thử lại.' 
          }), 
          {
            status: 503,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      if (status === 400) {
        // Check for regional restriction error
        if (errorDetail.toLowerCase().includes('image generation is not available')) {
          console.error('🌍 Regional restriction: Image generation blocked in this country');
          
          // 🔄 TRY OPENAI FALLBACK FOR RESTORE
          if (OPENAI_API_KEY && operation === 'restore') {
            console.log('🔄 Attempting OpenAI fallback for restoration...');
            
            try {
              // Use gpt-image-1 for image generation with the existing content
              const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${OPENAI_API_KEY}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  model: 'gpt-image-1',
                  messages: [
                    {
                      role: 'user',
                      content: content
                    }
                  ],
                  modalities: ['image', 'text']
                })
              });
              
              if (!openaiResponse.ok) {
                const openaiError = await openaiResponse.text();
                console.error('❌ OpenAI fallback failed:', openaiResponse.status, openaiError);
                throw new Error(`OpenAI failed: ${openaiResponse.status}`);
              }
              
              const openaiData = await openaiResponse.json();
              const restoredImageUrl = openaiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
              
              if (!restoredImageUrl) {
                throw new Error('No image in OpenAI response');
              }
              
              console.log('✅ OpenAI fallback successful for restoration');
              
              // Deduct 1 credit
              const { data: deductSuccess } = await supabaseClient.rpc('deduct_credit', {
                _user_id: user.id,
                _amount: 1,
                _reference_id: null
              });
              
              if (!deductSuccess) {
                console.error('Failed to deduct credit for OpenAI fallback');
              }
              
              // Get remaining credits
              const { data: remainingCredits } = await supabaseClient.rpc('get_user_credit_balance', {
                _user_id: user.id
              });
              
              return new Response(
                JSON.stringify({
                  processedImageUrl: restoredImageUrl,
                  provider: 'openai',
                  creditsRemaining: remainingCredits || 0
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              );
              
            } catch (fallbackError) {
              console.error('❌ OpenAI fallback failed completely:', fallbackError);
              // Continue to show regional restriction error below
            }
          }
          
          // If fallback failed or not available, show regional restriction error
          return new Response(
            JSON.stringify({ 
              error: '⚠️ Tính năng khôi phục ảnh AI bị chặn bởi Google ở khu vực của bạn.\n\n' +
                     '🔧 Giải pháp:\n\n' +
                     '1️⃣ Liên hệ admin để cấu hình OpenAI API key → Hệ thống sẽ tự động fallback sang OpenAI\n\n' +
                     '2️⃣ Sử dụng VPN kết nối đến US/EU để truy cập Google AI\n\n' +
                     '3️⃣ Chuyển sang tab "Tạo ảnh" nếu chỉ cần tạo ảnh mới (không restore)'
            }),
            {
              status: 451, // 451 Unavailable For Legal Reasons
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          );
        }
        
        // Other 400 errors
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
          error: `AI xử lý thất bại (mã lỗi: ${status}). ${errorDetail ? `Chi tiết: ${errorDetail.substring(0, 150)}` : 'Vui lòng thử lại sau.'}` 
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
      
      // Ensure the admin instruction is appended at the end of the analysis prompt
      const extraInstruction = typeof additionalInstructions === 'string' ? additionalInstructions.trim() : '';
      if (extraInstruction && !stylePrompt.includes(extraInstruction)) {
        stylePrompt = `${stylePrompt}\n\n${extraInstruction}`;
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
    
    // For image processing operations
    processedImageUrl = processedImageUrl || data.choices?.[0]?.message?.images?.[0]?.image_url?.url;

    if (!processedImageUrl) {
      console.error('No image in AI response:', JSON.stringify(data));

      // Detect safety refusal or confusion and try a safe-prompt fallback once
      try {
        const refusalText = (data?.choices?.[0]?.message?.content || '').toLowerCase();
        const looksLikeRefusal =
          refusalText.includes('cannot fulfill') ||
          refusalText.includes('violate') ||
          refusalText.includes('safety') ||
          refusalText.includes('không thể') ||
          refusalText.includes('vi phạm') ||
          refusalText.includes('không có hình ảnh') ||
          refusalText.includes('vui lòng cung cấp') ||
          refusalText.includes('no image') ||
          refusalText.includes('please provide');

        if (looksLikeRefusal) {
          console.warn('⚠️ AI refusal/confusion detected. Attempting safe prompt fallback...');

          const targetLang = language === 'vi' ? 'Vietnamese' : 'English';
          const sanitizeInstruction = `Rewrite the following user prompt into a SAFE, single-image ${targetLang} style description suitable for image generation. Remove ALL references to reference images, templates, or multiple images. Keep only the artistic style description. Output ONLY the revised prompt text without quotes or explanations.\n\nUser prompt:\n${prompt || ''}`;

          const sanitizeResp = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-2.5-flash',
              messages: [{ role: 'user', content: sanitizeInstruction }]
            })
          });

          if (sanitizeResp.ok) {
            const sanitizeData = await sanitizeResp.json();
            const safeUserPrompt = (sanitizeData.choices?.[0]?.message?.content || '').trim();

            const retryPrompt = [
              'Follow the user\'s instructions below, ensuring full policy compliance.\n',
              'USER INSTRUCTIONS (SAFE):',
              safeUserPrompt || (language === 'vi' ? 'Tăng chất lượng ảnh một cách tự nhiên, chuyên nghiệp.' : 'Enhance image quality naturally and professionally.'),
              '',
              'SYSTEM RULES:',
              '- Use ONLY the single image provided (the user\'s photo).',
              '- There is NO second reference image.',
              '- Preserve the person\'s identity and key features from the provided image.',
              '- Improve lighting, color balance, sharpness; keep composition unless the user requests changes.',
              '- Produce a natural, professional result.'
            ].join('\n');

            const retryContent = [
              { type: 'text', text: retryPrompt },
              { type: 'image_url', image_url: { url: imageUrl } }
            ];

            const retryResp = await callAIForImage(retryContent, 2);
            if (retryResp.ok) {
              const retryData = await retryResp.json();
              processedImageUrl = retryData.choices?.[0]?.message?.images?.[0]?.image_url?.url || null;
            }
          }
        }
      } catch (fallbackErr) {
        console.error('Safe prompt fallback failed:', fallbackErr);
      }

      if (!processedImageUrl) {
        return new Response(
          JSON.stringify({ 
            error: language === 'vi'
              ? 'AI không thể xử lý yêu cầu. Hãy thử với mô tả phong cách đơn giản hơn.'
              : 'AI could not process the request. Try with a simpler style description.',
            code: 'AI_GENERATION_FAILED',
            suggestion: language === 'vi'
              ? 'Thử: Đơn giản hóa prompt, tránh các yêu cầu phức tạp, hoặc thử lại sau ít phút.'
              : 'Try: Simplify the prompt, avoid complex requests, or retry after a few minutes.'
          }),
          {
            status: 422,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
    }

    // Generate second image for Mode 3 (dual version)
    let processedImageUrl2: string | null = null;
    if (generateDualImages) {
      console.log('Mode 3: Generating second image with user background context...');
      try {
        // Create simplified Mode 1 prompt (single image with style instructions)
        const intensityRaw = typeof options?.intensity === 'number' ? options.intensity : 100;
        const intensity = Math.max(0, Math.min(100, intensityRaw));
        
        let mode1Prompt = `Transform this photo according to the style description provided.

Apply the specified style elements (outfit, pose, hairstyle, artistic style) while keeping the background unchanged.

Intensity: ${intensity}% - Apply ${intensity}% of the described style while preserving the person's identity.`;
        
        if (prompt) {
          mode1Prompt += `\n\nStyle details: ${prompt}`;
        }

        mode1Prompt += `\n\nResult: The person transformed with the specified visual style in their original environment.`;

        const content2 = [
          { type: 'text', text: mode1Prompt },
          { type: 'image_url', image_url: { url: imageUrl } }
          // Reference image removed for OpenAI testing
        ];

        const response2 = await callAIForImage(content2);

        if (response2.ok) {
          const data2 = await response2.json();
          processedImageUrl2 = data2.choices?.[0]?.message?.images?.[0]?.image_url?.url || null;
          if (processedImageUrl2) {
            console.log('Mode 3: Second image generated successfully');
          } else {
            console.warn('Mode 3: Second image generation failed - no image in response');
          }
        } else {
          console.warn('Mode 3: Second image generation failed -', response2.status);
        }
      } catch (err) {
        console.error('Mode 3: Error generating second image:', err);
        // Continue with first image only
      }
    }

    // Guard: avoid identical output to inputs for style transfer (string or hash match)
    let identicalToInput = false;
    try {
      const getB64 = (s: string | undefined) => {
        const m = s?.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
        return m ? m[1] : null;
      };
      
      // Fetch and hash URL-based images
      const fetchAndHash = async (url: string | undefined): Promise<string | null> => {
        if (!url) return null;
        try {
          // Check if it's a base64 string
          const b64 = getB64(url);
          if (b64) {
            const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
            const h = await crypto.subtle.digest('SHA-256', bytes.buffer as ArrayBuffer);
            return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
          }
          
          // It's a URL, fetch it
          if (url.startsWith('http://') || url.startsWith('https://')) {
            const imgResponse = await fetch(url);
            if (!imgResponse.ok) {
              console.warn(`Failed to fetch image from URL: ${url.substring(0, 50)}... (${imgResponse.status})`);
              return null;
            }
            const arrayBuffer = await imgResponse.arrayBuffer();
            const h = await crypto.subtle.digest('SHA-256', arrayBuffer);
            return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
          }
          return null;
        } catch (err) {
          console.warn('Error fetching/hashing URL:', err);
          return null;
        }
      };

      const [pHash, iHash, rHash] = await Promise.all([
        fetchAndHash(processedImageUrl),
        fetchAndHash(imageUrl),
        fetchAndHash(referenceImage),
      ]);

      console.log('Hash comparison:', { 
        pHash: pHash?.substring(0, 8), 
        iHash: iHash?.substring(0, 8), 
        rHash: rHash?.substring(0, 8),
        processedIsUrl: processedImageUrl?.startsWith('http'),
        imageIsUrl: imageUrl?.startsWith('http'),
        referenceIsUrl: referenceImage?.startsWith('http')
      });

      if (
        (pHash && iHash && pHash === iHash) ||
        (pHash && rHash && pHash === rHash)
      ) {
        identicalToInput = true;
        console.warn('⚠️ IDENTICAL OUTPUT DETECTED via SHA-256 hash comparison. Will retry with swapped image order.');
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

        if (ignoreReference) {
          const retryPrompt = `FORCED TRANSFORMATION MODE - CRITICAL RETRY
Result MUST NOT be identical to the input image.
Make visible changes to color grading, lighting, background ambience, and stylization while preserving the person's identity from IMAGE 1.

Intensity: ${boosted}% (strong stylization while keeping identity).`;

          const retryContent = [
            { type: 'text', text: retryPrompt },
            { type: 'image_url', image_url: { url: imageUrl } }
          ];

          const retryResp = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-2.5-flash-image',
              messages: [{ role: 'user', content: retryContent }],
              modalities: ['image', 'text']
            })
          });

          if (retryResp.ok) {
            const retryData = await retryResp.json();
            const retryUrl = retryData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
            if (retryUrl && retryUrl !== imageUrl) {
              processedImageUrl = retryUrl;
            } else {
              console.warn('Retry (prompt-only) also produced identical image.');
            }
          } else {
            console.error('Retry request failed:', await retryResp.text());
          }
        } else {
          const retryPrompt = `FORCED TRANSFORMATION MODE - CRITICAL RETRY
Result MUST NOT be identical or near-identical to either input image.
Make visible changes to outfit, background, pose, lighting, and color grade.
Keep the identity of the person from the first input image.

Intensity: ${boosted}% (full style adoption to ensure transformation).`;

          // Reference image swap removed for OpenAI testing - using single image only
          console.log('🔄 Retry with single image (reference image removed for OpenAI testing)');
          const retryContent = [
            { type: 'text', text: retryPrompt },
            { type: 'image_url', image_url: { url: imageUrl } }         // User photo only
          ];

          const retryResp = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${LOVABLE_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-2.5-flash-image',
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
        }
      } catch (retryErr) {
        console.error('Retry error:', retryErr);
      }
    }

    // Create processed image record(s)
    const { data: imageRecord, error: dbError } = await supabaseClient
      .from('processed_images')
      .insert({
        user_id: user.id,
        original_url: imageUrl,
        processed_url: processedImageUrl,
        operation_type: operation,
        status: 'completed',
        metadata: { prompt, options, transformMode: 'template_background' }
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
    }

    // If Mode 3, save second image record
    let imageRecord2 = null;
    if (processedImageUrl2) {
      const { data: img2, error: dbError2 } = await supabaseClient
        .from('processed_images')
        .insert({
          user_id: user.id,
          original_url: imageUrl,
          processed_url: processedImageUrl2,
          operation_type: operation,
          status: 'completed',
          metadata: { prompt, options, transformMode: 'user_background' }
        })
        .select()
        .single();
      
      imageRecord2 = img2;
      if (dbError2) {
        console.error('Database error for second image:', dbError2);
      }
    }

    // Deduct credits (1 for single image, 2 for dual images)
    const creditsToDeduct = processedImageUrl2 ? 2 : 1;
    const { data: deductSuccess } = await supabaseClient.rpc('deduct_credit', {
      _user_id: user.id,
      _amount: creditsToDeduct,
      _reference_id: imageRecord?.id
    });

    if (!deductSuccess) {
      console.error('Failed to deduct credit');
    }

    // Track creative style usage if a style ID was provided
    if (requestBody.styleId) {
      const { error: usageError } = await supabaseClient
        .from('creative_style_usage')
        .insert({
          user_id: user.id,
          style_id: requestBody.styleId
        });
      
      if (usageError) {
        console.error('Failed to track style usage:', usageError);
      } else {
        // Increment the usage count on the creative_styles table
        const { data: currentStyle } = await supabaseClient
          .from('creative_styles')
          .select('usage_count')
          .eq('id', requestBody.styleId)
          .single();
        
        if (currentStyle) {
          const { error: incrementError } = await supabaseClient
            .from('creative_styles')
            .update({ usage_count: (currentStyle.usage_count || 0) + 1 })
            .eq('id', requestBody.styleId);
          
          if (incrementError) {
            console.error('Failed to increment usage count:', incrementError);
          } else {
            console.log(`✅ Style usage tracked for style ${requestBody.styleId}`);
          }
        }
      }
    }

    // Get updated credit balance
    const { data: newBalance } = await supabaseClient.rpc('get_user_credit_balance', {
      _user_id: user.id
    });

    console.log('Image(s) processed successfully, new credit balance:', newBalance);
    
    const responseData: any = { 
      processedImageUrl,
      creditsRemaining: newBalance || 0,
      modelUsed: aiModel
    };
    
    if (processedImageUrl2) {
      responseData.processedImageUrl2 = processedImageUrl2;
    }
    
    return new Response(
      JSON.stringify(responseData), 
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    // Catch-all error handler
    console.error('Unexpected error in process-image:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
    
    const errorMessage = error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định';
    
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
    
    // Determine error type for logging
    let errorType = 'unknown';
    if (errorMessage.includes('quota') || errorMessage.includes('limit')) {
      errorType = 'rate_limit';
    } else if (errorMessage.includes('timeout') || errorMessage.includes('time out')) {
      errorType = 'timeout';
    } else if (errorMessage.includes('content') || errorMessage.includes('policy')) {
      errorType = 'content_policy';
    }
    
    // Auto-log error
    await logFeatureError(userId, 'process-image', errorType, errorMessage);
    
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