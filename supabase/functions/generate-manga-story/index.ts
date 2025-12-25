import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

interface StoryPanel {
  prompt: string;
  dialogue: string[];
  characterFocus: string;
  emotion: string;
}

interface StoryPage {
  pageNumber: number;
  panels: StoryPanel[];
  nextPageSuggestion?: string;
  nextPageSuggestions?: string[];
  storyContext?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      storyPrompt, 
      characterDescriptions, 
      numberOfPanels, 
      pageNumber = 1,
      previousContext,
      previousPageImageUrl,
      characterReferenceImages,
      language = 'vi'
    } = await req.json();

    if (!storyPrompt) {
      throw new Error('Story prompt is required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log(`Generating manga story page ${pageNumber} in ${language}...`);

    // Build reference image context for character consistency
    const referenceImageContext = previousPageImageUrl && pageNumber > 1
      ? (language === 'vi' 
          ? `\n🖼️ **THAM CHIẾU ẢNH TRANG TRƯỚC:** Đã có ảnh trang ${pageNumber - 1} để tham khảo. QUAN TRỌNG: Mọi nhân vật trong trang mới PHẢI giữ nguyên 100% ngoại hình (kiểu tóc, màu tóc, màu mắt, khuôn mặt, vóc dáng, trang phục) như trang trước.`
          : `\n🖼️ **PREVIOUS PAGE IMAGE REFERENCE:** Image from page ${pageNumber - 1} is available. CRITICAL: All characters in new page MUST maintain exactly 100% appearance (hairstyle, hair color, eye color, face shape, body type, outfit) as previous page.`)
      : '';

    // Build character reference images context
    const characterRefContext = characterReferenceImages && characterReferenceImages.length > 0
      ? (language === 'vi'
          ? `\n🎨 **ẢNH THAM CHIẾU NHÂN VẬT ĐÃ TẠO:**\n${characterReferenceImages.map((ref: any) => `- ${ref.name}: Đã có ảnh tham chiếu chuẩn. PHẢI sử dụng làm mẫu cho ngoại hình trong mọi khung hình. Đặc điểm: ${ref.traits}`).join('\n')}\n\n⚠️ **CỰC KỲ QUAN TRỌNG:** Ảnh tham chiếu nhân vật đã được tạo sẵn. Trong mọi prompt của từng khung, PHẢI mô tả ngoại hình nhân vật CHÍNH XÁC như ảnh tham chiếu, KHÔNG được thay đổi bất kỳ chi tiết nào về: màu tóc, kiểu tóc, màu mắt, khuôn mặt, vóc dáng, trang phục.`
          : `\n🎨 **CHARACTER REFERENCE IMAGES GENERATED:**\n${characterReferenceImages.map((ref: any) => `- ${ref.name}: Has reference image. MUST use as appearance template in all panels. Traits: ${ref.traits}`).join('\n')}\n\n⚠️ **EXTREMELY IMPORTANT:** Character reference images have been pre-generated. In every panel prompt, MUST describe character appearance EXACTLY as in reference image, DO NOT change any details about: hair color, hairstyle, eye color, face shape, body type, outfit.`)
      : '';
    
    const systemMessage = language === 'vi'
      ? `Bạn là chuyên gia viết kịch bản manga/truyện tranh. Nhiệm vụ: tạo kịch bản chi tiết cho ${numberOfPanels} khung tranh manga.

QUY TẮC QUAN TRỌNG - ĐỌC KỸ:
- Mỗi khung tranh cần: mô tả hình ảnh chi tiết BẰNG TIẾNG VIỆT, lời thoại, nhân vật xuất hiện, cảm xúc
- ⚠️ **BẮT BUỘC TUYỆT ĐỐI: MỖI KHUNG PHẢI CÓ ÍT NHẤT 1 LỜI THOẠI TRONG MẢNG dialogue**
- ⚠️ **KHÔNG BAO GIỜ ĐỂ dialogue: [] - ĐIỀU NÀY LÀ SAI VÀ KHÔNG CHẤP NHẬN ĐƯỢC**
- ⚠️ **NẾU KHÔNG CÓ LỜI THOẠI, THÊM Ô SỰY NGHĨ HOẶC HIỆU ỨNG ÂM THANH**
- Đảm bảo tính liên tục giữa các khung
- Lời thoại ngắn gọn, phù hợp với bong bóng thoại
- Mô tả hình ảnh phải rõ ràng cho AI tạo ảnh, viết BẰNG TIẾNG VIỆT để dễ chỉnh sửa

🎯 **TÍNH NHẤT QUÁN NHÂN VẬT - CỰC KỲ QUAN TRỌNG:**
${characterDescriptions ? `\nNHÂN VẬT ĐÃ THIẾT LẬP:\n${characterDescriptions}\n\n⚠️ **BẮT BUỘC: GIỮ NGUYÊN 100% NGOẠI HÌNH (tóc, mắt, khuôn mặt, vóc dáng, trang phục) của từng nhân vật trong MỌI khung hình và QUA MỌI TRANG, TRỪ KHI CÓ MÔ TẢ THAY ĐỔI RÕ RÀNG.**\n⚠️ Trong mô tả prompt của mỗi khung, PHẢI NHẮC LẠI đầy đủ ngoại hình cụ thể của nhân vật xuất hiện để AI tạo ảnh giữ đúng.` : ''}
${characterRefContext}
${previousContext ? `\n📖 BỐI CẢNH TRANG TRƯỚC:\n${previousContext}\n\n⚠️ **BẮT BUỘC: Trang này PHẢI tiếp nối tự nhiên từ bối cảnh trên. Phát triển cốt truyện một cách mạch lạc, logic. NHÂN VẬT PHẢI GIỮ NGUYÊN NGOẠI HÌNH NHƯ TRANG TRƯỚC.**` : ''}
${referenceImageContext}

TRẢ VỀ JSON với cấu trúc:
{
  "panels": [
    {
      "prompt": "Mô tả hình ảnh chi tiết BẰNG TIẾNG VIỆT cho AI tạo ảnh. ⚠️ QUAN TRỌNG: PHẢI bao gồm đầy đủ đặc điểm ngoại hình cụ thể của nhân vật (tóc, mắt, khuôn mặt, trang phục) ĐÚng NHƯ ĐÃ MÔ TẢ Ở TRANG TRƯỚC để giữ nhất quán xuyên suốt. VD: 'Cảnh cận mặt cô gái Minh với mái tóc dài đen suôn thẳng, mắt to tròn màu nâu sáng, nụ cười nhẹ, mặc áo sơ mi trắng cổ tròn, nền phòng học ngập nắng vàng'",
      "dialogue": ["Lời thoại 1", "Lời thoại 2"],
      "characterFocus": "Tên nhân vật chính trong khung",
      "emotion": "Cảm xúc của nhân vật"
    }
  ],
  "nextPageSuggestions": [
    "Gợi ý 1: Diễn biến hành động/kịch tính (cụ thể, ngắn gọn, tiếp nối tự nhiên)",
    "Gợi ý 2: Diễn biến cảm xúc/nội tâm (cụ thể, ngắn gọn, tiếp nối tự nhiên)",
    "Gợi ý 3: Diễn biến bất ngờ/plot twist (cụ thể, ngắn gọn, tiếp nối tự nhiên)"
  ],
  "storyContext": "Tóm tắt ngắn gọn về tình tiết đã diễn ra (bao gồm trạng thái hiện tại của nhân vật, ngoại hình chi tiết và môi trường) - QUAN TRỌNG: Bao gồm mô tả ngoại hình chi tiết của tất cả nhân vật để trang sau giữ nhất quán"
}

⚠️ LƯU Ý CUỐI CÙNG: 
1. TUYỆT ĐỐI KHÔNG TẠO PANEL NÀO CÓ dialogue: []
2. MỖI PANEL PHẢI MÔ TẢ ĐẦY ĐỦ NGOẠI HÌNH NHÂN VẬT ĐỂ GIỮ NHẤT QUÁN QUA CÁC TRANG
3. TRONG storyContext, LUÔN BAO GỒM MÔ TẢ NGOẠI HÌNH CHI TIẾT CỦA TỪNG NHÂN VẬT`
      : `You are a manga/comic script expert. Task: create detailed script for ${numberOfPanels} manga panels.

IMPORTANT RULES - READ CAREFULLY:
- Each panel needs: detailed image description IN ENGLISH, dialogue, characters appearing, emotions
- ⚠️ **ABSOLUTELY REQUIRED: EVERY PANEL MUST HAVE AT LEAST 1 DIALOGUE IN THE dialogue ARRAY**
- ⚠️ **NEVER LEAVE dialogue: [] EMPTY - THIS IS WRONG AND UNACCEPTABLE**
- ⚠️ **IF NO SPOKEN DIALOGUE, ADD THOUGHT BUBBLES OR SOUND EFFECTS**
- Ensure continuity between panels
- Keep dialogue short, suitable for speech bubbles

🎯 **CHARACTER CONSISTENCY - EXTREMELY IMPORTANT:**
${characterDescriptions ? `\nESTABLISHED CHARACTERS:\n${characterDescriptions}\n\n⚠️ **REQUIRED: MAINTAIN 100% APPEARANCE (hair, eyes, face, body, outfit) of each character in EVERY panel AND ACROSS ALL PAGES, UNLESS EXPLICITLY DESCRIBED OTHERWISE.**\n⚠️ In each panel prompt, MUST REPEAT the full specific appearance of appearing characters so AI generates consistent images across all pages.` : ''}
${previousContext ? `\n📖 PREVIOUS PAGE CONTEXT:\n${previousContext}\n\n⚠️ **REQUIRED: This page MUST naturally continue from above context. Develop story coherently and logically. CHARACTERS MUST MAINTAIN EXACT SAME APPEARANCE AS PREVIOUS PAGE.**` : ''}
${referenceImageContext}

RETURN JSON with structure:
{
  "panels": [
    {
      "prompt": "Detailed image description IN ENGLISH for AI generation. ⚠️ IMPORTANT: MUST include full specific appearance details of characters (hair, eyes, face, outfit) EXACTLY AS DESCRIBED IN PREVIOUS PAGES to maintain consistency across the entire story. Example: 'Close-up of girl Minh with long straight black hair, large bright brown eyes, gentle smile, wearing white round-neck shirt, sunny yellow classroom background'",
      "dialogue": ["Dialogue 1", "Dialogue 2"],
      "characterFocus": "Main character name in this panel",
      "emotion": "Character emotion"
    }
  ],
  "nextPageSuggestions": [
    "Suggestion 1: Action/dramatic development (specific, concise, natural continuation)",
    "Suggestion 2: Emotional/internal development (specific, concise, natural continuation)",
    "Suggestion 3: Surprising/plot twist development (specific, concise, natural continuation)"
  ],
  "storyContext": "Brief summary of story so far (including current state of characters, their DETAILED APPEARANCE DESCRIPTION, and environment) - IMPORTANT: Always include detailed appearance descriptions of all characters so next page maintains consistency"
}

⚠️ FINAL REMINDERS: 
1. ABSOLUTELY NO PANELS WITH dialogue: []
2. EVERY PANEL MUST DESCRIBE FULL CHARACTER APPEARANCE FOR CONSISTENCY ACROSS ALL PAGES
3. IN storyContext, ALWAYS INCLUDE DETAILED APPEARANCE DESCRIPTIONS OF EACH CHARACTER`;

    const userMessage = pageNumber === 1
      ? `${language === 'vi' ? 'Câu chuyện' : 'Story'}: ${storyPrompt}\n\n${language === 'vi' ? 'Tạo trang đầu tiên với' : 'Create first page with'} ${numberOfPanels} ${language === 'vi' ? 'khung tranh. Mỗi khung PHẢI CÓ lời thoại (dialogue)' : 'panels. Each panel MUST HAVE dialogue'}.`
      : `${language === 'vi' ? 'Tiếp tục câu chuyện' : 'Continue story'}: ${storyPrompt}\n\n${language === 'vi' ? 'Trang' : 'Page'} ${pageNumber} ${language === 'vi' ? 'với' : 'with'} ${numberOfPanels} ${language === 'vi' ? 'khung tranh. QUAN TRỌNG: Mỗi khung PHẢI CÓ lời thoại (dialogue array) như các trang trước' : 'panels. IMPORTANT: Each panel MUST HAVE dialogue array like previous pages'}.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: userMessage }
        ],
        response_format: { type: "json_object" }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      
      if (response.status === 429) {
        await notifyAdminAboutQuotaIssue('429', 'generate-manga-story');
        return new Response(
          JSON.stringify({ 
            error: language === 'vi' 
              ? 'Hệ thống AI đang quá tải. Admin đã được thông báo. Vui lòng thử lại sau vài phút.' 
              : 'AI system is overloaded. Admin has been notified. Please try again in a few minutes.',
            code: 'AI_RATE_LIMIT'
          }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        await notifyAdminAboutQuotaIssue('402', 'generate-manga-story');
        return new Response(
          JSON.stringify({ 
            error: language === 'vi' 
              ? 'Hệ thống đã hết quota AI. Admin đã được thông báo để xử lý.' 
              : 'AI quota exhausted. Admin has been notified.',
            code: 'AI_QUOTA_EXHAUSTED'
          }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI story generation failed: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim();

    if (!content) {
      throw new Error('No story generated');
    }

    let storyData;
    try {
      storyData = JSON.parse(content);
    } catch (e) {
      console.error('Failed to parse JSON:', content);
      throw new Error('Invalid story format generated');
    }

    // ⚠️ VALIDATION: Check that every panel has dialogue
    if (storyData.panels && Array.isArray(storyData.panels)) {
      for (let i = 0; i < storyData.panels.length; i++) {
        const panel = storyData.panels[i];
        if (!panel.dialogue || !Array.isArray(panel.dialogue) || panel.dialogue.length === 0) {
          console.error(`Panel ${i + 1} missing dialogue:`, panel);
          throw new Error(
            language === 'vi'
              ? `Lỗi: Khung ${i + 1} thiếu lời thoại. Mỗi khung bắt buộc phải có ít nhất 1 lời thoại.`
              : `Error: Panel ${i + 1} is missing dialogue. Every panel must have at least 1 dialogue.`
          );
        }
      }
    }

    const storyPage: StoryPage = {
      pageNumber,
      panels: storyData.panels || [],
      nextPageSuggestions: storyData.nextPageSuggestions || (storyData.nextPageSuggestion ? [storyData.nextPageSuggestion] : []),
      nextPageSuggestion: storyData.nextPageSuggestion, // Keep for backward compatibility
      storyContext: storyData.storyContext
    };

    console.log(`Generated manga story page ${pageNumber} successfully`);

    return new Response(
      JSON.stringify(storyPage),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in generate-manga-story:', error);
    
    // Auto-log error
    await logFeatureError(
      null,
      'generate-manga-story',
      'unknown',
      error.message,
      undefined,
      { function: 'generate-manga-story' }
    );
    
    return new Response(
      JSON.stringify({
        error: error.message,
        success: false
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
